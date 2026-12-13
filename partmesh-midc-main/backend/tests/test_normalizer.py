from app.services.matching_service import compute_hybrid_score
from app.services.normalizer import normalize_part_string


def test_normalize_handwritten_bearing_string() -> None:
    result = normalize_part_string("brg 6205 zz SKF make (2 pcs)")
    assert result.normalized_category == "Bearing"
    assert result.part_number == "6205-ZZ"
    assert result.manufacturer == "SKF"
    assert result.quantity_available == 2
    assert result.normalized_name == "Bearing 6205-ZZ SKF"


def test_normalize_sensor_string() -> None:
    result = normalize_part_string("Omron E2E-X5ME1 Inductive Proximity Sensor 24VDC qty: 3 nos")
    assert result.normalized_category == "Sensor"
    assert result.manufacturer == "OMRON"
    assert result.part_number == "E2E-X5ME1"
    assert result.quantity_available == 3


def test_normalize_belt_string() -> None:
    result = normalize_part_string("Fenner V-Belt B-52 Classical Industrial (10 pcs)")
    assert result.normalized_category == "Belt"
    assert result.manufacturer == "FENNER"
    assert result.part_number == "B-52"
    assert result.quantity_available == 10


def test_hybrid_score_weighting() -> None:
    fuzzy, semantic, composite = compute_hybrid_score(
        query="6205 bearing",
        candidate_text="Bearing 6205-ZZ SKF",
        semantic_similarity_0_to_1=0.85,
    )
    assert semantic == 85.0
    assert 0.0 <= fuzzy <= 100.0
    assert composite == round((0.4 * fuzzy) + (0.6 * semantic), 2)
