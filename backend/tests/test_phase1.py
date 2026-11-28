"""Phase 1 acceptance: auth, cases, witnesses, testimony records and media."""

from tests.conftest import (
    OPERATOR,
    OUTSIDER,
    PNG_BYTES,
    VIEWER,
    add_member,
    auth,
    create_case,
    create_testimony,
    create_witness,
    login,
    wav_bytes,
)


def test_login_success_and_failure(client) -> None:
    token = login(client, OPERATOR)
    assert token

    me = client.get("/api/auth/me", headers=auth(token))
    assert me.status_code == 200
    assert me.json()["role"] == "operator"

    bad = client.post(
        "/api/auth/login",
        json={"email": OPERATOR[0], "password": "wrong-password"},
    )
    assert bad.status_code == 401
    assert bad.json()["detail"]["code"] == "invalid_credentials"


def test_unauthenticated_returns_structured_401(client) -> None:
    response = client.get("/api/cases")
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "not_authenticated"
    assert response.headers["www-authenticate"] == "Bearer"


def test_case_creation_and_membership_isolation(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    outsider = login(client, OUTSIDER)

    forbidden = client.post(
        "/api/cases",
        json={"title": "Viewer attempt", "description": ""},
        headers=auth(viewer),
    )
    assert forbidden.status_code == 403
    assert forbidden.json()["detail"]["code"] == "operator_required"

    case = create_case(client, operator, "Membership Case")

    operator_cases = client.get("/api/cases", headers=auth(operator)).json()
    assert [item["id"] for item in operator_cases] == [case["id"]]
    assert operator_cases[0]["role"] == "operator"
    assert operator_cases[0]["witness_count"] == 0

    assert client.get("/api/cases", headers=auth(viewer)).json() == []
    assert client.get(f"/api/cases/{case['id']}", headers=auth(viewer)).status_code == 404
    assert client.get(f"/api/cases/{case['id']}", headers=auth(outsider)).status_code == 404

    add_member(case["id"], VIEWER[0])
    viewed = client.get(f"/api/cases/{case['id']}", headers=auth(viewer))
    assert viewed.status_code == 200
    assert viewed.json()["role"] == "viewer"


def test_witness_identifiers_and_operator_only_creation(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])

    first = create_witness(client, operator, case["id"], "Witness One")
    second = create_witness(client, operator, case["id"])
    assert first["identifier"] == "W001"
    assert second["identifier"] == "W002"
    assert second["display_name"] is None

    denied = client.post(
        f"/api/cases/{case['id']}/witnesses",
        json={"display_name": "Nope"},
        headers=auth(viewer),
    )
    assert denied.status_code == 403

    listed = client.get(
        f"/api/cases/{case['id']}/witnesses", headers=auth(viewer)
    ).json()
    assert [w["identifier"] for w in listed] == ["W001", "W002"]


def test_transcript_corrections_preserve_the_original(client) -> None:
    operator = login(client, OPERATOR)
    case = create_case(client, operator)
    witness = create_witness(client, operator, case["id"])
    testimony = create_testimony(
        client,
        operator,
        witness["id"],
        "I was outside the shop when the car arrived.",
    )

    assert testimony["transcript_version"] == 1
    assert testimony["original_transcript"] == "I was outside the shop when the car arrived."
    assert testimony["processing_status"] == "transcribed"
    assert testimony["transcript_versions"][0]["is_original"] is True

    correction = client.post(
        f"/api/testimonies/{testimony['id']}/transcript-corrections",
        json={"text": "I was outside the convenience shop when the car arrived."},
        headers=auth(operator),
    )
    assert correction.status_code == 201
    assert correction.json()["version"] == 2

    refreshed = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(operator)
    ).json()
    assert refreshed["transcript_version"] == 2
    assert refreshed["original_transcript"] == "I was outside the shop when the car arrived."
    assert refreshed["effective_transcript"].startswith("I was outside the convenience shop")
    assert len(refreshed["transcript_versions"]) == 2


def test_audio_upload_links_and_streams(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    outsider = login(client, OUTSIDER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])
    witness = create_witness(client, operator, case["id"])
    testimony = create_testimony(client, operator, witness["id"])

    audio = wav_bytes()
    upload = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "audio"},
        files={"file": ("statement.wav", audio, "audio/wav")},
        headers=auth(operator),
    )
    assert upload.status_code == 201, upload.text
    asset = upload.json()
    assert asset["asset_type"] == "audio"
    assert asset["mime_type"] == "audio/wav"
    assert asset["content_url"].endswith("/content")

    refreshed = client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(operator)
    ).json()
    assert refreshed["original_audio_asset_id"] == asset["id"]
    assert refreshed["processing_status"] == "uploaded"

    content = client.get(f"/api/media/{asset['id']}/content", headers=auth(operator))
    assert content.status_code == 200
    assert content.content == audio
    assert content.headers["content-type"] == "audio/wav"

    duplicate = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "audio"},
        files={"file": ("statement.wav", audio, "audio/wav")},
        headers=auth(operator),
    )
    assert duplicate.status_code == 201
    assert duplicate.json()["id"] == asset["id"]

    assert client.get(
        f"/api/media/{asset['id']}/content", headers=auth(viewer)
    ).status_code == 200
    assert client.get(
        f"/api/media/{asset['id']}/content", headers=auth(outsider)
    ).status_code == 404


def test_media_validation_rejects_wrong_empty_and_oversized_files(client) -> None:
    operator = login(client, OPERATOR)
    case = create_case(client, operator)
    witness = create_witness(client, operator, case["id"])
    testimony = create_testimony(client, operator, witness["id"])

    wrong_type = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "audio"},
        files={"file": ("image.png", PNG_BYTES, "image/png")},
        headers=auth(operator),
    )
    assert wrong_type.status_code == 422
    assert wrong_type.json()["detail"]["code"] == "invalid_audio_file"

    empty = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "audio"},
        files={"file": ("empty.wav", b"", "audio/wav")},
        headers=auth(operator),
    )
    assert empty.status_code == 422
    assert empty.json()["detail"]["code"] == "empty_file"

    oversized = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "audio"},
        files={"file": ("big.wav", b"\x00" * (1024 * 1024 + 1), "audio/wav")},
        headers=auth(operator),
    )
    assert oversized.status_code == 413
    assert oversized.json()["detail"]["code"] == "file_too_large"


def test_viewer_cannot_upload_generate_or_correct(client) -> None:
    operator = login(client, OPERATOR)
    viewer = login(client, VIEWER)
    case = create_case(client, operator)
    add_member(case["id"], VIEWER[0])
    witness = create_witness(client, operator, case["id"])
    testimony = create_testimony(client, operator, witness["id"], "A short statement.")

    upload = client.post(
        f"/api/testimonies/{testimony['id']}/media",
        data={"asset_type": "reference_image"},
        files={"file": ("scene.png", PNG_BYTES, "image/png")},
        headers=auth(viewer),
    )
    assert upload.status_code == 403

    correction = client.post(
        f"/api/testimonies/{testimony['id']}/transcript-corrections",
        json={"text": "Changed."},
        headers=auth(viewer),
    )
    assert correction.status_code == 403

    # The viewer can still read the testimony.
    assert client.get(
        f"/api/testimonies/{testimony['id']}", headers=auth(viewer)
    ).status_code == 200
