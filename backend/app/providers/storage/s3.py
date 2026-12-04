"""S3-compatible object storage (Cloudflare R2, AWS S3, MinIO).

Media bytes are stored outside the database and served back through the
authenticated API, so buckets can stay private. Provider errors are mapped to
deliberate ``AppError`` responses; raw boto3/HTTP details never reach the UI.
"""

import hashlib
import logging

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.core.errors import AppError
from app.providers.storage.base import StorageObject, StorageProvider

logger = logging.getLogger(__name__)

_MISSING_CODES = {"404", "NoSuchKey", "NotFound"}

_UNAVAILABLE_MESSAGE = "The media store is temporarily unavailable."
_MISSING_MESSAGE = "The stored media file is missing."


class S3StorageProvider(StorageProvider):
    def __init__(
        self,
        *,
        bucket: str,
        endpoint_url: str,
        region: str,
        access_key_id: str,
        secret_access_key: str,
    ) -> None:
        self.bucket = bucket
        self._client = boto3.client(
            "s3",
            endpoint_url=endpoint_url or None,
            region_name=region or "auto",
            aws_access_key_id=access_key_id,
            aws_secret_access_key=secret_access_key,
            config=Config(
                signature_version="s3v4",
                s3={"addressing_style": "path"},
                # R2 does not accept the default flexible-checksum headers.
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
                retries={"max_attempts": 3, "mode": "standard"},
                connect_timeout=10,
                read_timeout=60,
            ),
        )

    def save(self, key: str, data: bytes) -> StorageObject:
        try:
            self._client.put_object(Bucket=self.bucket, Key=key, Body=data)
        except (BotoCoreError, ClientError) as exc:
            logger.warning("S3 put_object failed for %s: %s", key, exc)
            raise AppError(502, "storage_unavailable", _UNAVAILABLE_MESSAGE) from exc
        return StorageObject(
            key=key,
            size=len(data),
            sha256=hashlib.sha256(data).hexdigest(),
        )

    def read(self, key: str) -> bytes:
        try:
            response = self._client.get_object(Bucket=self.bucket, Key=key)
            body = response["Body"]
            return body.read()
        except ClientError as exc:
            code = str(exc.response.get("Error", {}).get("Code", ""))
            if code in _MISSING_CODES:
                raise AppError(404, "media_file_missing", _MISSING_MESSAGE) from exc
            logger.warning("S3 get_object failed for %s: %s", key, exc)
            raise AppError(502, "storage_unavailable", _UNAVAILABLE_MESSAGE) from exc
        except (BotoCoreError, KeyError) as exc:
            logger.warning("S3 get_object failed for %s: %s", key, exc)
            raise AppError(502, "storage_unavailable", _UNAVAILABLE_MESSAGE) from exc

    def delete(self, key: str) -> None:
        try:
            self._client.delete_object(Bucket=self.bucket, Key=key)
        except (BotoCoreError, ClientError) as exc:
            logger.warning("S3 delete_object failed for %s: %s", key, exc)
            raise AppError(502, "storage_unavailable", _UNAVAILABLE_MESSAGE) from exc
