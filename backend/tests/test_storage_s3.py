"""Unit tests for the S3-compatible storage provider (no network)."""

import hashlib
from pathlib import Path
from types import SimpleNamespace

import pytest
from botocore.exceptions import ClientError

from app.core.errors import AppError
from app.providers.storage.factory import get_storage
from app.providers.storage.s3 import S3StorageProvider


class FakeBody:
    def __init__(self, data: bytes) -> None:
        self._data = data

    def read(self) -> bytes:
        return self._data


class FakeS3Client:
    def __init__(self) -> None:
        self.objects: dict[tuple[str, str], bytes] = {}
        self.get_error: Exception | None = None
        self.put_error: Exception | None = None
        self.delete_error: Exception | None = None

    def put_object(self, **kwargs) -> None:
        if self.put_error is not None:
            raise self.put_error
        self.objects[(kwargs["Bucket"], kwargs["Key"])] = kwargs["Body"]

    def get_object(self, **kwargs) -> dict[str, FakeBody]:
        if self.get_error is not None:
            raise self.get_error
        value = self.objects.get((kwargs["Bucket"], kwargs["Key"]))
        if value is None:
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return {"Body": FakeBody(value)}

    def delete_object(self, **kwargs) -> None:
        if self.delete_error is not None:
            raise self.delete_error
        self.objects.pop((kwargs["Bucket"], kwargs["Key"]), None)


@pytest.fixture
def fake_client(monkeypatch) -> FakeS3Client:
    client = FakeS3Client()
    monkeypatch.setattr(
        "app.providers.storage.s3.boto3.client", lambda *args, **kwargs: client
    )
    return client


def make_provider() -> S3StorageProvider:
    return S3StorageProvider(
        bucket="media",
        endpoint_url="https://account.r2.cloudflarestorage.com",
        region="auto",
        access_key_id="key",
        secret_access_key="secret",
    )


def test_save_read_delete_round_trip(fake_client) -> None:
    provider = make_provider()
    payload = b"hello r2"

    stored = provider.save("cases/c1/audio/a.wav", payload)

    assert stored.key == "cases/c1/audio/a.wav"
    assert stored.size == len(payload)
    assert stored.sha256 == hashlib.sha256(payload).hexdigest()
    assert provider.read("cases/c1/audio/a.wav") == payload

    provider.delete("cases/c1/audio/a.wav")
    assert fake_client.objects == {}


def test_read_missing_maps_to_404(fake_client) -> None:
    provider = make_provider()

    with pytest.raises(AppError) as excinfo:
        provider.read("does/not/exist")

    assert excinfo.value.status_code == 404
    assert excinfo.value.code == "media_file_missing"


def test_read_backend_error_maps_to_502(fake_client) -> None:
    fake_client.get_error = ClientError(
        {"Error": {"Code": "AccessDenied"}}, "GetObject"
    )
    provider = make_provider()

    with pytest.raises(AppError) as excinfo:
        provider.read("key")

    assert excinfo.value.status_code == 502
    assert excinfo.value.code == "storage_unavailable"


def test_save_backend_error_does_not_leak(fake_client) -> None:
    fake_client.put_error = ClientError(
        {"Error": {"Code": "AccessDenied"}}, "PutObject"
    )
    provider = make_provider()

    with pytest.raises(AppError) as excinfo:
        provider.save("key", b"data")

    assert excinfo.value.code == "storage_unavailable"
    assert "AccessDenied" not in excinfo.value.message


def test_factory_builds_s3_when_configured(fake_client, monkeypatch) -> None:
    settings = SimpleNamespace(
        storage_provider="s3",
        media_root_path=Path("."),
        s3_bucket="media",
        s3_endpoint_url="https://account.r2.cloudflarestorage.com",
        s3_region="auto",
        s3_access_key_id="key",
        s3_secret_access_key="secret",
    )
    monkeypatch.setattr("app.providers.storage.factory.get_settings", lambda: settings)
    get_storage.cache_clear()
    try:
        provider = get_storage()
    finally:
        get_storage.cache_clear()

    assert isinstance(provider, S3StorageProvider)


def test_factory_rejects_incomplete_s3(monkeypatch) -> None:
    settings = SimpleNamespace(
        storage_provider="s3",
        media_root_path=Path("."),
        s3_bucket="",
        s3_endpoint_url="",
        s3_region="",
        s3_access_key_id="",
        s3_secret_access_key="",
    )
    monkeypatch.setattr("app.providers.storage.factory.get_settings", lambda: settings)
    get_storage.cache_clear()
    try:
        with pytest.raises(AppError) as excinfo:
            get_storage()
    finally:
        get_storage.cache_clear()

    assert excinfo.value.code == "storage_provider_misconfigured"
