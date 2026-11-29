"""Validated AI contracts.

Every AI operation returns one of these models. Cross-field rules keep source and
certainty honest: an explicit attribute needs an excerpt, an inference needs an
explanation, and an AI interpretation can never masquerade as explicit testimony.
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field, field_validator, model_validator

from app.core.enums import Certainty, SourceType
from app.schemas.common import APIModel

EntityKind = Literal["person", "object", "vehicle", "location", "environment", "other"]


class SceneAttribute(APIModel):
    value: str = Field(min_length=1, max_length=2000)
    source_type: SourceType
    certainty: Certainty
    excerpt: str | None = Field(default=None, max_length=4000)
    explanation: str | None = Field(default=None, max_length=2000)

    @field_validator("excerpt", "explanation")
    @classmethod
    def _strip_optional(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @model_validator(mode="after")
    def _source_certainty_rules(self) -> SceneAttribute:
        testimony_sources = {
            SourceType.ORIGINAL_TESTIMONY,
            SourceType.CLARIFICATION_RESPONSE,
            SourceType.USER_CORRECTION,
        }
        if (
            self.certainty == Certainty.EXPLICIT
            and self.source_type in testimony_sources
            and self.excerpt is None
        ):
            raise ValueError("An explicit testimony attribute requires a source excerpt.")
        if self.certainty == Certainty.INFERRED and self.explanation is None:
            raise ValueError("An inferred attribute requires an explanation.")
        if (
            self.source_type == SourceType.AI_INTERPRETATION
            and self.certainty == Certainty.EXPLICIT
        ):
            raise ValueError("An AI interpretation cannot be labelled explicit.")
        return self


class SceneEntity(APIModel):
    kind: EntityKind = "other"
    label: SceneAttribute
    attributes: list[SceneAttribute] = Field(default_factory=list)


class MissingInformation(APIModel):
    key: str = Field(min_length=1, max_length=80)
    description: str = Field(min_length=1, max_length=2000)
    required_for_scene: bool = True


class TestimonyAnalysis(APIModel):
    scene_ready: bool = False
    entities: list[SceneEntity] = Field(default_factory=list)
    spatial_relationships: list[SceneAttribute] = Field(default_factory=list)
    actions: list[SceneAttribute] = Field(default_factory=list)
    temporal_references: list[SceneAttribute] = Field(default_factory=list)
    witness_viewpoint: SceneAttribute | None = None
    uncertainties: list[SceneAttribute] = Field(default_factory=list)
    missing_information: list[MissingInformation] = Field(default_factory=list)


class ImageAnalysis(APIModel):
    visible: list[SceneAttribute] = Field(default_factory=list)
    interpretations: list[SceneAttribute] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


class ClarificationQuestion(APIModel):
    key: str = Field(min_length=1, max_length=80)
    text: str = Field(min_length=1, max_length=500)


class ClarificationPlan(APIModel):
    scene_ready: bool = True
    questions: list[ClarificationQuestion] = Field(default_factory=list)


class SceneSpecification(APIModel):
    title: str = Field(min_length=1, max_length=200)
    summary: str = Field(min_length=1, max_length=4000)
    setting: SceneAttribute
    entities: list[SceneEntity] = Field(default_factory=list)
    actions: list[SceneAttribute] = Field(default_factory=list)
    temporal: list[SceneAttribute] = Field(default_factory=list)
    spatial: list[SceneAttribute] = Field(default_factory=list)
    uncertainties: list[SceneAttribute] = Field(default_factory=list)
    clarifications: list[SceneAttribute] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


def iter_attributes(specification: SceneSpecification) -> list[SceneAttribute]:
    """Every attribute in a scene specification, for coverage checks and tests."""
    attributes: list[SceneAttribute] = [specification.setting]
    for entity in specification.entities:
        attributes.append(entity.label)
        attributes.extend(entity.attributes)
    attributes.extend(specification.actions)
    attributes.extend(specification.temporal)
    attributes.extend(specification.spatial)
    attributes.extend(specification.uncertainties)
    attributes.extend(specification.clarifications)
    return attributes
