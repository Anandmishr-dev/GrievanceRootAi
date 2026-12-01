import math
import re
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.evidence import search_evidence

VALID_CATEGORIES = [
    "water",
    "roads",
    "electricity",
    "sanitation",
    "drainage",
    "public safety",
    "other",
]

# Bilingual lexicon mapping English, Devanagari Hindi, and Romanized Hindi terms
# to canonical English semantic concepts for cross-lingual matching & classification.
CONCEPT_SYNONYMS: Dict[str, List[str]] = {
    "water": ["water", "pani", "paani", "jal", "पानी", "जल", "पेयजल"],
    "pipeline": ["pipeline", "pipe", "mainline", "पाइप", "पाइपलाइन", "नल"],
    "leakage": ["leak", "leakage", "burst", "broken pipe", "रिसाव", "लीक", "लीकेज", "फूट", "टूटी"],
    "dirty": ["dirty", "muddy", "contaminated", "smell", "foul", "turbid", "yellow", "गंदा", "मटमैला", "बदबू", "दूषित"],
    "pressure": ["low pressure", "no water", "irregular", "shortage", "supply", "दबाव", "कम दबाव", "आपूर्ति", "सप्लाई", "नहीं आ रहा"],
    "road": ["road", "street", "asphalt", "highway", "lane", "sadak", "सड़क", "रोड", "मार्ग"],
    "pothole": ["pothole", "potholes", "crater", "damaged", "broken road", "caved", "gaddha", "गड्ढा", "गड्ढे", "खराब", "टूटी सड़क", "धंस"],
    "waterlogging": ["waterlogging", "flooded", "stagnant", "puddle", "जलभराव", "पानी भरा", "भराव"],
    "electricity": ["electricity", "power", "current", "voltage", "outage", "blackout", "bijli", "बिजली", "करंट", "वोल्टेज", "कटौती"],
    "transformer": ["transformer", "feeder", "substation", "sparking", "fuse", "ट्रांसफार्मर", "फीडर", "स्पार्किंग", "फॉल्ट"],
    "streetlight": ["streetlight", "street light", "lamp", "pole", "dark", "स्ट्रीटलाइट", "स्ट्रीट लाइट", "खंभा", "अंधेरा", "बत्ती"],
    "drainage": ["drain", "drainage", "sewer", "sewage", "manhole", "nala", "naali", "नाली", "नाला", "सीवर", "सीवेज", "मैनहोल"],
    "overflow": ["overflow", "overflowing", "choked", "blocked", "clogged", "silt", "ओवरफ्लो", "जाम", "बंद", "उफन", "गाद"],
    "sanitation": ["garbage", "trash", "waste", "dump", "sweeping", "cleanliness", "kachra", "कचरा", "गंदगी", "सफाई", "कूड़ा"],
    "safety": ["safety", "unsafe", "accident", "harassment", "stray", "open wire", "hazard", "सुरक्षा", "दुर्घटना", "खतरा", "खुला तार"],
    "school_hospital": ["school", "hospital", "clinic", "college", "children", "स्कूल", "अस्पताल", "बच्चे"],
    "narmada": ["narmada", "kolar", "tanker", "नर्मदा", "कोलार", "टैंकर"],
}

CATEGORY_RULES: Dict[str, Dict[str, float]] = {
    "water": {
        "water": 2.4,
        "pipeline": 2.2,
        "leakage": 2.0,
        "dirty": 1.8,
        "pressure": 2.0,
        "narmada": 2.0,
        "tap": 1.5,
        "drinking": 2.0,
        "tanker": 1.6,
        "पेयजल": 2.6,
        "पानी": 2.2,
        "जल": 2.0,
        "पाइपलाइन": 2.2,
    },
    "roads": {
        "road": 2.4,
        "pothole": 2.8,
        "asphalt": 2.2,
        "speedbreaker": 1.8,
        "footpath": 1.6,
        "underpass": 1.5,
        "traffic": 1.2,
        "सड़क": 2.6,
        "गड्ढा": 2.8,
        "गड्ढे": 2.8,
        "डामर": 2.2,
    },
    "electricity": {
        "electricity": 2.8,
        "power": 2.2,
        "transformer": 2.6,
        "voltage": 2.2,
        "outage": 2.5,
        "blackout": 2.5,
        "feeder": 2.0,
        "cable": 1.7,
        "बिजली": 2.8,
        "ट्रांसफार्मर": 2.6,
        "कटौती": 2.3,
        "वोल्टेज": 2.2,
    },
    "drainage": {
        "drainage": 2.8,
        "drain": 2.5,
        "sewer": 2.7,
        "sewage": 2.7,
        "manhole": 2.5,
        "overflow": 2.0,
        "waterlogging": 1.8,
        "नाली": 2.7,
        "नाला": 2.7,
        "सीवर": 2.8,
        "सीवेज": 2.8,
        "मैनहोल": 2.5,
        "जलभराव": 2.0,
    },
    "sanitation": {
        "sanitation": 2.6,
        "garbage": 2.8,
        "trash": 2.6,
        "waste": 2.3,
        "dump": 2.2,
        "sweeping": 2.2,
        "mosquito": 1.6,
        "कचरा": 2.8,
        "कूड़ा": 2.7,
        "सफाई": 2.5,
        "गंदगी": 2.2,
    },
    "public safety": {
        "safety": 2.5,
        "streetlight": 2.2,
        "dark": 1.8,
        "accident": 2.4,
        "open wire": 2.5,
        "stray": 2.0,
        "unsafe": 2.5,
        "cctv": 2.2,
        "traffic signal": 2.0,
        "सुरक्षा": 2.6,
        "अंधेरा": 1.9,
        "स्ट्रीटलाइट": 2.2,
        "दुर्घटना": 2.4,
        "खतरा": 2.2,
    },
}

SEVERITY_KEYWORDS: Dict[str, float] = {
    "contaminated": 9.0,
    "dirty": 7.0,
    "sewage": 8.0,
    "sparking": 10.0,
    "open wire": 10.0,
    "electrocution": 10.0,
    "accident": 9.0,
    "injury": 9.0,
    "hospital": 7.0,
    "school": 7.0,
    "children": 6.0,
    "days": 4.0,
    "week": 5.0,
    "urgent": 6.0,
    "emergency": 9.0,
    "no water": 8.0,
    "flooded": 7.0,
    "manhole": 8.0,
    "दूषित": 9.0,
    "गंदा": 7.0,
    "दुर्घटना": 9.0,
    "खतरा": 8.0,
    "स्पार्किंग": 10.0,
    "अस्पताल": 7.0,
    "स्कूल": 7.0,
    "मैनहोल": 8.0,
}

CATEGORY_LABELS_HI: Dict[str, str] = {
    "water": "पेयजल / जल आपूर्ति",
    "roads": "सड़क एवं गड्ढे",
    "electricity": "बिजली आपूर्ति",
    "sanitation": "स्वच्छता एवं कचरा प्रबंधन",
    "drainage": "नाली एवं सीवेज",
    "public safety": "सार्वजनिक सुरक्षा एवं स्ट्रीटलाइट",
    "other": "अन्य नागरिक समस्या",
}


def _normalize_text(text: str) -> str:
    cleaned = (text or "").lower()
    cleaned = re.sub(r"[^\w\s\u0900-\u097F]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def _extract_semantic_tokens(text: str) -> List[str]:
    normalized_text = _normalize_text(text)
    if not normalized_text:
        return []

    raw_words = normalized_text.split()
    tokens: List[str] = []

    for word in raw_words:
        if len(word) > 1:
            tokens.append(word)

    # Bigrams for phrase matching
    for index in range(len(raw_words) - 1):
        tokens.append(f"{raw_words[index]}_{raw_words[index + 1]}")

    # Bilingual concept expansion so Hindi & English complaints match semantically
    for concept, synonyms in CONCEPT_SYNONYMS.items():
        for synonym in synonyms:
            if synonym in normalized_text:
                tokens.append(f"concept:{concept}")
                tokens.append(f"concept:{concept}")  # double weight for semantic anchor

    # Character 4-grams for fuzzy spelling & Hindi stem robustness
    compact = normalized_text.replace(" ", "_")
    for index in range(max(0, len(compact) - 3)):
        tokens.append(f"c4:{compact[index:index + 4]}")

    return tokens


def classify_complaint(
    description: str,
    title: str = "",
    user_category: Optional[str] = None,
) -> Dict[str, Any]:
    combined = f"{title} {description}".strip()
    norm = _normalize_text(combined)
    tokens = set(_extract_semantic_tokens(combined))

    scores: Dict[str, float] = {cat: 0.0 for cat in VALID_CATEGORIES if cat != "other"}
    matched_signals: Dict[str, List[str]] = defaultdict(list)

    for cat, rules in CATEGORY_RULES.items():
        for term, weight in rules.items():
            if term in norm or f"concept:{term}" in tokens:
                scores[cat] += weight
                matched_signals[cat].append(term)

    best_cat = max(scores, key=lambda c: scores[c])
    best_score = scores[best_cat]
    total_score = sum(scores.values())

    if best_score < 1.5:
        predicted = "other"
        confidence = 0.45
        signals: List[str] = []
    else:
        predicted = best_cat
        ratio = best_score / max(total_score, 1e-6)
        confidence = round(min(0.97, max(0.52, 0.45 + ratio * 0.42 + min(best_score, 8.0) * 0.015)), 2)
        signals = sorted(set(matched_signals[best_cat]))[:5]

    normalized_user_cat = (user_category or "").strip().lower()
    matches_user = bool(normalized_user_cat and normalized_user_cat == predicted)

    if signals:
        sig_str = ", ".join(signals)
        explanation_en = (
            f"AI classified this grievance as '{predicted}' ({int(confidence * 100)}% confidence) "
            f"based on detected civic indicators: {sig_str}."
        )
        explanation_hi = (
            f"AI ने प्राप्त संकेतों ({sig_str}) के आधार पर इस शिकायत को "
            f"'{CATEGORY_LABELS_HI.get(predicted, predicted)}' श्रेणी में वर्गीकृत किया है "
            f"(विश्वास स्तर: {int(confidence * 100)}%)।"
        )
    else:
        explanation_en = (
            f"AI assigned '{predicted}' ({int(confidence * 100)}% confidence) because "
            "no high-weight domain keywords dominated the text."
        )
        explanation_hi = (
            f"स्पष्ट प्रमुख कीवर्ड न मिलने के कारण AI ने इसे '{CATEGORY_LABELS_HI.get(predicted, predicted)}' "
            f"श्रेणी में रखा है (विश्वास स्तर: {int(confidence * 100)}%)।"
        )

    if normalized_user_cat and not matches_user and predicted != "other":
        explanation_en += f" Note: Citizen selected '{normalized_user_cat}', while text also suggests '{predicted}'."
        explanation_hi += f" नोट: नागरिक ने '{normalized_user_cat}' चुना है, जबकि विवरण '{predicted}' की ओर भी संकेत करता है।"

    return {
        "predicted_category": predicted,
        "confidence": confidence,
        "matched_signals": signals,
        "matches_user_category": matches_user,
        "explanation_en": explanation_en,
        "explanation_hi": explanation_hi,
    }


def _build_tfidf_vectors(texts: List[str]) -> List[Dict[str, float]]:
    tokenized_docs = [_extract_semantic_tokens(text) for text in texts]
    doc_count = len(tokenized_docs)
    if doc_count == 0:
        return []

    doc_frequency: Counter = Counter()
    for tokens in tokenized_docs:
        doc_frequency.update(set(tokens))

    vectors: List[Dict[str, float]] = []
    for tokens in tokenized_docs:
        term_frequency = Counter(tokens)
        total_tokens = max(len(tokens), 1)
        vector: Dict[str, float] = {}
        norm_sq = 0.0
        for token, count in term_frequency.items():
            idf = math.log((1 + doc_count) / (1 + doc_frequency[token])) + 1.0
            tfidf_weight = (count / total_tokens) * idf
            vector[token] = tfidf_weight
            norm_sq += tfidf_weight * tfidf_weight
        norm = math.sqrt(norm_sq) or 1.0
        for token in vector:
            vector[token] /= norm
        vectors.append(vector)
    return vectors


def _cosine_sim(vec_a: Dict[str, float], vec_b: Dict[str, float]) -> float:
    if len(vec_a) > len(vec_b):
        vec_a, vec_b = vec_b, vec_a
    return sum(weight * vec_b.get(token, 0.0) for token, weight in vec_a.items())


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_km = 6371.0
    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)
    haversine_term = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(delta_lon / 2) ** 2
    )
    return 2 * earth_radius_km * math.asin(min(1.0, math.sqrt(haversine_term)))


def _to_date(value: Any) -> date:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    if isinstance(value, datetime):
        return value.date()
    return date.fromisoformat(str(value)[:10])


def _build_match_entry(
    other_complaint: dict,
    similarity_percent: float,
    match_type: str,
    distance_km: float,
    reason_en: str,
    reason_hi: str,
) -> dict:
    """Format a single similar-complaint entry for API responses."""
    return {
        "complaint_code": other_complaint["complaint_code"],
        "title": other_complaint["title"],
        "locality": other_complaint["locality"],
        "category": other_complaint["category"],
        "status": other_complaint["status"],
        "incident_date": str(other_complaint["incident_date"]),
        "similarity_percent": similarity_percent,
        "match_type": match_type,
        "distance_km": round(distance_km, 2),
        "reason_en": reason_en,
        "reason_hi": reason_hi,
    }


def analyze_similar_and_duplicates(complaints: List[dict]) -> Tuple[Dict[int, List[dict]], List[dict]]:
    """
    Computes semantic similarity across all complaints and classifies matches into:
    - repeat_same_user: high similarity + identical citizen_hash
    - independent_corroboration: high similarity + distinct citizen_hash
    - related_pattern: moderate similarity in nearby area/category
    """
    if not complaints:
        return {}, []

    texts = [
        f"{complaint['title']} {complaint['description']} {complaint['locality']} {complaint['category']}"
        for complaint in complaints
    ]
    vectors = _build_tfidf_vectors(texts)
    concept_sets = [
        {
            token
            for token in _extract_semantic_tokens(f"{complaint['title']} {complaint['description']}")
            if token.startswith("concept:")
        }
        for complaint in complaints
    ]

    per_complaint_matches: Dict[int, List[dict]] = defaultdict(list)
    pair_summaries: List[dict] = []

    total_complaints = len(complaints)
    for i in range(total_complaints):
        complaint_a = complaints[i]
        for j in range(i + 1, total_complaints):
            complaint_b = complaints[j]
            lexical_similarity = _cosine_sim(vectors[i], vectors[j])
            concepts_a = concept_sets[i]
            concepts_b = concept_sets[j]
            # Blend concept-level Jaccard similarity so Hindi and English reports match semantically.
            if concepts_a and concepts_b:
                union_len = len(concepts_a | concepts_b)
                concept_similarity = len(concepts_a & concepts_b) / max(1, union_len)
                similarity_score = max(
                    lexical_similarity,
                    0.35 * lexical_similarity + 0.65 * concept_similarity,
                )
            else:
                similarity_score = lexical_similarity

            same_locality = complaint_a["locality"] == complaint_b["locality"]
            same_category = complaint_a["category"] == complaint_b["category"]
            dist_km = haversine_km(
                complaint_a["latitude"],
                complaint_a["longitude"],
                complaint_b["latitude"],
                complaint_b["longitude"],
            )

            # Locality + category context boost for short descriptions
            effective_sim = similarity_score + (0.08 if same_locality and same_category else 0.0)
            if effective_sim < 0.30:
                continue

            same_citizen = bool(
                complaint_a["citizen_hash"]
                and complaint_a["citizen_hash"] == complaint_b["citizen_hash"]
            )

            if effective_sim >= 0.40 or (same_locality and same_category and effective_sim >= 0.34):
                if same_citizen:
                    match_type = "repeat_same_user"
                    reason_en = (
                        f"High semantic similarity ({int(similarity_score * 100)}%) from the same reporter hash — "
                        "flagged as a repeat submission so priority is not artificially inflated."
                    )
                    reason_hi = (
                        f"एक ही नागरिक पहचान से {int(similarity_score * 100)}% समान शिकायत — "
                        "इसे दोहराव (Repeat) के रूप में चिह्नित किया गया है।"
                    )
                else:
                    match_type = "independent_corroboration"
                    reason_en = (
                        f"Semantic similarity ({int(similarity_score * 100)}%) from a different citizen "
                        f"({round(dist_km, 2)} km apart) — strengthens independent verification."
                    )
                    reason_hi = (
                        f"अलग नागरिक द्वारा {int(similarity_score * 100)}% समान शिकायत "
                        f"({round(dist_km, 2)} किमी दूरी) — स्वतंत्र पुष्टि को मजबूत करता है।"
                    )
            else:
                match_type = "related_pattern"
                reason_en = f"Related civic complaint pattern ({int(similarity_score * 100)}% text overlap)."
                reason_hi = f"समान नागरिक समस्या पैटर्न ({int(similarity_score * 100)}% समानता)।"

            similarity_percent = round(min(0.99, similarity_score) * 100, 1)

            per_complaint_matches[complaint_a["id"]].append(
                _build_match_entry(
                    complaint_b, similarity_percent, match_type, dist_km, reason_en, reason_hi
                )
            )
            per_complaint_matches[complaint_b["id"]].append(
                _build_match_entry(
                    complaint_a, similarity_percent, match_type, dist_km, reason_en, reason_hi
                )
            )

            if match_type in ("repeat_same_user", "independent_corroboration"):
                pair_summaries.append(
                    {
                        "pair_id": f"{complaint_a['complaint_code']}__{complaint_b['complaint_code']}",
                        "complaint_a": complaint_a["complaint_code"],
                        "complaint_b": complaint_b["complaint_code"],
                        "title_a": complaint_a["title"],
                        "title_b": complaint_b["title"],
                        "locality": (
                            complaint_a["locality"]
                            if same_locality
                            else f"{complaint_a['locality']} / {complaint_b['locality']}"
                        ),
                        "category": complaint_a["category"],
                        "similarity_percent": similarity_percent,
                        "match_type": match_type,
                        "distance_km": round(dist_km, 2),
                        "reason_en": reason_en,
                        "reason_hi": reason_hi,
                    }
                )

    for complaint_id in per_complaint_matches:
        per_complaint_matches[complaint_id].sort(
            key=lambda match: match["similarity_percent"], reverse=True
        )

    pair_summaries.sort(
        key=lambda pair: (
            0 if pair["match_type"] == "independent_corroboration" else 1,
            -pair["similarity_percent"],
        )
    )
    return per_complaint_matches, pair_summaries


def _generate_root_cause_hypotheses(
    category: str,
    locality: str,
    members: List[dict],
    all_locality_complaints: List[dict],
) -> List[dict]:
    """
    Synthesizes transparent, UNVERIFIED root-cause hypotheses from complaint patterns.
    Explicitly avoids presenting hypotheses as confirmed facts.
    """
    combined_text = " ".join(
        f"{m['title']} {m['description']}" for m in members
    ).lower()
    tokens = set(_extract_semantic_tokens(combined_text))
    codes = [m["complaint_code"] for m in members]
    other_cats = {c["category"] for c in all_locality_complaints if c["category"] != category}

    hypotheses: List[dict] = []

    if category == "water":
        if "concept:dirty" in tokens or "concept:leakage" in tokens:
            cross_note = (
                " Concurrent drainage/sewage reports exist in this locality, elevating cross-contamination risk."
                if "drainage" in other_cats
                else ""
            )
            hypotheses.append(
                {
                    "hypothesis_id": f"RC-{locality[:4].upper()}-W1",
                    "title": "Possible pipeline joint leakage or localized cross-contamination",
                    "title_hi": "पाइपलाइन जोड़ में रिसाव या स्थानीय दूषित मिश्रण की संभावित आशंका",
                    "confidence": "Medium-High (Pattern-Based, Unverified)",
                    "is_verified": False,
                    "disclaimer": "Unverified AI hypothesis — requires water turbidity/chlorine testing and line pressure check before confirmation.",
                    "disclaimer_hi": "असत्यापित AI परिकल्पना — पुष्टि से पहले जल गुणवत्ता और पाइपलाइन दबाव की फील्ड जांच आवश्यक है।",
                    "evidence_summary": (
                        f"{len(members)} water complaints in {locality} cite turbidity, foul odor, or pressure drops.{cross_note}"
                    ),
                    "supporting_complaints": codes[:6],
                    "verification_steps": [
                        "Collect residual chlorine and turbidity samples from 3 affected households.",
                        "Inspect distribution valve chambers and nearby sewer crossings for seepage.",
                    ],
                    "verification_steps_hi": [
                        "प्रभावित घरों से क्लोरीन और मटमैलेपन के पानी के नमूने जांचें।",
                        "वाल्व चैंबर और पास की सीवर लाइन के रिसाव की फील्ड जांच करें।",
                    ],
                }
            )
        if "concept:pressure" in tokens or not hypotheses:
            hypotheses.append(
                {
                    "hypothesis_id": f"RC-{locality[:4].upper()}-W2",
                    "title": "Possible distribution valve throttling or peak-hour tail-end pressure drop",
                    "title_hi": "वितरण वाल्व असंतुलन या अंतिम छोर पर कम दबाव की संभावना",
                    "confidence": "Medium (Pattern-Based, Unverified)",
                    "is_verified": False,
                    "disclaimer": "Unverified AI hypothesis — confirm with overhead tank release schedule and pump logs.",
                    "disclaimer_hi": "असत्यापित AI परिकल्पना — टंकी सप्लाई शेड्यूल और पंप लॉग से सत्यापित करें।",
                    "evidence_summary": f"Repeated low-supply reports concentrated across landmarks in {locality}.",
                    "supporting_complaints": codes[:6],
                    "verification_steps": [
                        "Compare sluice valve opening times with tail-end pressure gauge readings.",
                    ],
                    "verification_steps_hi": [
                        "स्लुइस वाल्व खुलने के समय और अंतिम छोर के प्रेशर गेज डेटा का मिलान करें।",
                    ],
                }
            )

    elif category == "roads":
        water_linked = "concept:waterlogging" in tokens or "drainage" in other_cats
        hypotheses.append(
            {
                "hypothesis_id": f"RC-{locality[:4].upper()}-R1",
                "title": (
                    "Possible asphalt stripping accelerated by stagnant stormwater / poor side-drain slope"
                    if water_linked
                    else "Possible repeated heavy-vehicle stress on fatigued road wearing course"
                ),
                "title_hi": (
                    "जलभराव और कमजोर साइड-ड्रेन ढलान के कारण डामर परत उखड़ने की संभावना"
                    if water_linked
                    else "भारी यातायात भार और पुरानी सड़क सतह के कारण गड्ढे बनने की संभावना"
                ),
                "confidence": "Medium-High (Pattern-Based, Unverified)" if water_linked else "Medium (Pattern-Based, Unverified)",
                "is_verified": False,
                "disclaimer": "Unverified AI hypothesis — requires PWD core/subgrade inspection before full resurfacing.",
                "disclaimer_hi": "असत्यापित AI परिकल्पना — मरम्मत से पहले PWD द्वारा सब-ग्रेड जांच आवश्यक है।",
                "evidence_summary": (
                    f"{len(members)} road damage complaints in {locality}"
                    + (" alongside waterlogging/drainage signals." if water_linked else " citing recurring potholes.")
                ),
                "supporting_complaints": codes[:6],
                "verification_steps": [
                    "Inspect road shoulder drainage gradient before cold-mix or hot-mix patching.",
                    "Check recent utility trenching permits along the affected stretch.",
                ],
                "verification_steps_hi": [
                    "पैचवर्क से पहले सड़क किनारे की नाली की ढलान की जांच करें।",
                    "संबंधित मार्ग पर हालिया केबल/पाइप खुदाई अनुमतियों की जांच करें।",
                ],
            }
        )

    elif category == "drainage":
        hypotheses.append(
            {
                "hypothesis_id": f"RC-{locality[:4].upper()}-D1",
                "title": "Possible silt accumulation or solid-waste bottleneck in downstream culvert/sewer line",
                "title_hi": "नाली/सीवर के निचले हिस्से में गाद या ठोस कचरे के अवरोध की संभावना",
                "confidence": "Medium-High (Pattern-Based, Unverified)",
                "is_verified": False,
                "disclaimer": "Unverified AI hypothesis — requires manhole flow-level and desilting inspection.",
                "disclaimer_hi": "असत्यापित AI परिकल्पना — मैनहोल प्रवाह और गाद की वास्तविक जांच आवश्यक है।",
                "evidence_summary": (
                    f"{len(members)} drainage/sewage overflow reports in {locality}"
                    + (" with concurrent sanitation waste reports." if "sanitation" in other_cats else ".")
                ),
                "supporting_complaints": codes[:6],
                "verification_steps": [
                    "Check downstream manhole invert levels for silt or plastic blockage.",
                    "Verify desilting roster completion in adjacent ward lanes.",
                ],
                "verification_steps_hi": [
                    "निचले मैनहोल में गाद या प्लास्टिक रुकावट की जांच करें।",
                    "सटे हुए वार्ड की नालियों की सफाई लॉगबुक जांचें।",
                ],
            }
        )

    elif category == "sanitation":
        hypotheses.append(
            {
                "hypothesis_id": f"RC-{locality[:4].upper()}-S1",
                "title": "Possible missed door-to-door collection cycle or secondary transfer point overflow",
                "title_hi": "कचरा संग्रहण वाहन चक्र चूकने या सेकेंडरी डंप पॉइंट भरने की संभावना",
                "confidence": "Medium (Pattern-Based, Unverified)",
                "is_verified": False,
                "disclaimer": "Unverified AI hypothesis — verify against ward GPS vehicle route logs.",
                "disclaimer_hi": "असत्यापित AI परिकल्पना — कचरा वाहन GPS रूट लॉग से जांच करें।",
                "evidence_summary": f"{len(members)} sanitation complaints clustered in {locality} over consecutive days.",
                "supporting_complaints": codes[:6],
                "verification_steps": [
                    "Audit tipper vehicle GPS logs for missed lanes over the past 7 days.",
                    "Inspect open waste accumulation spots for bin capacity shortfall.",
                ],
                "verification_steps_hi": [
                    "पिछले 7 दिनों के कचरा वाहन GPS लॉग की जांच करें।",
                    "प्रभावित स्थलों पर डस्टबिन क्षमता की समीक्षा करें।",
                ],
            }
        )

    elif category in ("electricity", "public safety"):
        hypotheses.append(
            {
                "hypothesis_id": f"RC-{locality[:4].upper()}-E1",
                "title": "Possible feeder relay/timer malfunction or localized pole-line fault",
                "title_hi": "फीडर रिले/टाइमर खराबी या स्थानीय पोल-लाइन फॉल्ट की संभावना",
                "confidence": "Medium (Pattern-Based, Unverified)",
                "is_verified": False,
                "disclaimer": "Unverified AI hypothesis — requires electrical lineman insulation and timer check.",
                "disclaimer_hi": "असत्यापित AI परिकल्पना — लाइनमैन द्वारा फेज, रिले और टाइमर जांच आवश्यक है।",
                "evidence_summary": f"{len(members)} {category} grievances in {locality} referencing outages, sparking, or unlit stretches.",
                "supporting_complaints": codes[:6],
                "verification_steps": [
                    "Test feeder pillar timer switch and phase load balance during evening peak.",
                    "Inspect exposed service cables near poles and pedestrian crossings.",
                ],
                "verification_steps_hi": [
                    "शाम के समय फीडर पिलर टाइमर और फेज लोड की जांच करें।",
                    "खंभों और पैदल मार्गों के पास खुले तारों का निरीक्षण करें।",
                ],
            }
        )

    else:
        hypotheses.append(
            {
                "hypothesis_id": f"RC-{locality[:4].upper()}-O1",
                "title": "Localized civic maintenance gap requiring ward-level inspection",
                "title_hi": "स्थानीय स्तर पर रखरखाव जांच की आवश्यकता वाला संभावित मुद्दा",
                "confidence": "Low-Medium (Pattern-Based, Unverified)",
                "is_verified": False,
                "disclaimer": "Unverified AI hypothesis — inspect complaint descriptions directly.",
                "disclaimer_hi": "असत्यापित AI परिकल्पना — कृपया शिकायत विवरण की प्रत्यक्ष जांच करें।",
                "evidence_summary": f"{len(members)} complaint(s) grouped in {locality}.",
                "supporting_complaints": codes[:6],
                "verification_steps": ["Assign ward inspector for initial site verification."],
                "verification_steps_hi": ["प्रारंभिक स्थल जांच के लिए वार्ड निरीक्षक नियुक्त करें।"],
            }
        )

    return hypotheses


def calculate_priority_score(
    members: List[dict],
    evidence_count: int = 0,
    reference_date: Optional[date] = None,
) -> Dict[str, Any]:
    """
    Transparent 0-100 priority score based on:
    1. Severity (max 30)
    2. Independent affected users (max 25) — repeat reports from same citizen_hash excluded
    3. Unresolved duration (max 20)
    4. Geographic spread across landmarks/spots (max 15)
    5. Supporting evidence items (max 10)
    """
    ref = reference_date or datetime.now(timezone.utc).date()

    # 1. Severity (max 30)
    combined_text = " ".join(f"{m['title']} {m['description']}" for m in members).lower()
    sev_points = 10.0  # base civic issue severity
    matched_sev = []
    for kw, weight in SEVERITY_KEYWORDS.items():
        if kw in combined_text:
            sev_points += weight * 0.55
            matched_sev.append(kw)
    if any(m["category"] in ("water", "public safety", "drainage") for m in members):
        sev_points += 3.0
    severity_score = round(min(30.0, sev_points), 1)

    # 2. Independent affected users (max 25)
    unique_citizens = {m["citizen_hash"] for m in members if m.get("citizen_hash")}
    independent_users = max(1, len(unique_citizens))
    independent_users_score = round(min(25.0, independent_users * 4.5), 1)

    # 3. Duration of unresolved complaints (max 20)
    unresolved_dates = [
        _to_date(m["incident_date"]) for m in members if m["status"] != "Resolved"
    ]
    if unresolved_dates:
        oldest_unresolved = min(unresolved_dates)
        unresolved_days = max(1, (ref - oldest_unresolved).days)
        duration_score = round(min(20.0, unresolved_days * 1.4), 1)
    else:
        unresolved_days = 0
        duration_score = 2.0  # already resolved cluster

    # 4. Geographic spread across distinct landmarks / coordinates (max 15)
    distinct_landmarks = {
        (m.get("landmark") or "").strip().lower() or m["locality"].lower()
        for m in members
    }
    spread_count = len(distinct_landmarks)
    geographic_spread_score = round(min(15.0, 3.0 + (spread_count - 1) * 3.5), 1)

    # 5. Evidence (max 10)
    evidence_score = round(min(10.0, evidence_count * 5.0), 1)

    total_score = round(
        min(
            100.0,
            severity_score
            + independent_users_score
            + duration_score
            + geographic_spread_score
            + evidence_score,
        ),
        1,
    )

    if not unresolved_dates:
        total_score = round(min(total_score, 28.0), 1)

    if total_score >= 75:
        tier = "Critical"
    elif total_score >= 55:
        tier = "High"
    elif total_score >= 35:
        tier = "Medium"
    else:
        tier = "Low"

    repeat_count = max(0, len(members) - independent_users)
    explanation_en = (
        f"Score {total_score}/100 ({tier}): Severity {severity_score}/30"
        + (f" ({', '.join(matched_sev[:3])})" if matched_sev else "")
        + f" + {independent_users} independent citizen(s) ({independent_users_score}/25; "
        f"{repeat_count} repeat submission(s) excluded)"
        + f" + {unresolved_days} unresolved day(s) ({duration_score}/20)"
        + f" + {spread_count} distinct landmark(s) ({geographic_spread_score}/15)"
        + f" + {evidence_count} evidence item(s) ({evidence_score}/10)."
    )
    explanation_hi = (
        f"प्राथमिकता स्कोर {total_score}/100 ({tier}): गंभीरता {severity_score}/30, "
        f"स्वतंत्र नागरिक {independent_users} ({independent_users_score}/25; {repeat_count} दोहराव अलग रखे गए), "
        f"लंबित अवधि {unresolved_days} दिन ({duration_score}/20), "
        f"भौगोलिक फैलाव {spread_count} स्थान ({geographic_spread_score}/15), "
        f"साक्ष्य {evidence_count} ({evidence_score}/10)।"
    )

    return {
        "score": total_score,
        "tier": tier,
        "independent_users": independent_users,
        "repeat_submissions": repeat_count,
        "unresolved_days": unresolved_days,
        "distinct_landmarks": spread_count,
        "breakdown": {
            "severity": severity_score,
            "independent_users": independent_users_score,
            "duration": duration_score,
            "geographic_spread": geographic_spread_score,
            "evidence": evidence_score,
        },
        "explanation_en": explanation_en,
        "explanation_hi": explanation_hi,
    }


def build_clusters(complaints: List[dict]) -> Tuple[List[dict], Dict[int, str]]:
    """
    Groups complaints into geographic + category + temporal clusters.
    Returns (clusters_list, complaint_id_to_cluster_id).
    """
    if not complaints:
        return [], {}

    by_locality: Dict[str, List[dict]] = defaultdict(list)
    for c in complaints:
        by_locality[c["locality"]].append(c)

    grouped: Dict[Tuple[str, str], List[dict]] = defaultdict(list)
    for c in complaints:
        grouped[(c["locality"], c["category"])].append(c)

    clusters: List[dict] = []
    complaint_to_cluster: Dict[int, str] = {}

    for (locality, category), members in grouped.items():
        members_sorted = sorted(members, key=lambda m: str(m["incident_date"]))
        dates = [_to_date(m["incident_date"]) for m in members_sorted]
        start_d = min(dates)
        end_d = max(dates)
        span_days = max(1, (end_d - start_d).days + 1)

        slug_loc = re.sub(r"[^A-Z0-9]", "", locality.upper())[:6] or "BHOPAL"
        slug_cat = re.sub(r"[^A-Z0-9]", "", category.upper())[:5] or "OTHER"
        cluster_id = f"CLU-{slug_loc}-{slug_cat}"

        ev = search_evidence(locality=locality, category=category)
        evidence_items = ev["items"]

        priority = calculate_priority_score(
            members_sorted,
            evidence_count=len(evidence_items),
        )
        hypotheses = _generate_root_cause_hypotheses(
            category=category,
            locality=locality,
            members=members_sorted,
            all_locality_complaints=by_locality[locality],
        )

        avg_lat = round(sum(m["latitude"] for m in members_sorted) / len(members_sorted), 6)
        avg_lng = round(sum(m["longitude"] for m in members_sorted) / len(members_sorted), 6)

        pending_count = sum(1 for m in members_sorted if m["status"] == "Pending")
        investigating_count = sum(1 for m in members_sorted if m["status"] == "Under Investigation")
        resolved_count = sum(1 for m in members_sorted if m["status"] == "Resolved")

        for m in members_sorted:
            complaint_to_cluster[m["id"]] = cluster_id

        clusters.append(
            {
                "cluster_id": cluster_id,
                "locality": locality,
                "zone": members_sorted[0].get("zone", "Bhopal Municipal Area"),
                "category": category,
                "center_lat": avg_lat,
                "center_lng": avg_lng,
                "complaint_count": len(members_sorted),
                "independent_user_count": priority["independent_users"],
                "repeat_same_user_count": priority["repeat_submissions"],
                "pending_count": pending_count,
                "investigating_count": investigating_count,
                "resolved_count": resolved_count,
                "date_range_start": str(start_d),
                "date_range_end": str(end_d),
                "duration_days": span_days,
                "priority_score": priority["score"],
                "priority_tier": priority["tier"],
                "priority_breakdown": priority["breakdown"],
                "priority_explanation_en": priority["explanation_en"],
                "priority_explanation_hi": priority["explanation_hi"],
                "root_cause_hypotheses": hypotheses,
                "complaint_codes": [m["complaint_code"] for m in members_sorted],
                "landmarks": sorted({m["landmark"] for m in members_sorted if m.get("landmark")})[:5],
                "evidence_items": evidence_items,
            }
        )

    clusters.sort(key=lambda cl: (cl["priority_score"], cl["complaint_count"]), reverse=True)
    return clusters, complaint_to_cluster


def build_citizen_instructions(category: str, status: str, complaint_code: str) -> Dict[str, List[str]]:
    base_en = [
        f"Save your unique Complaint ID ({complaint_code}) to track status anytime without logging in.",
    ]
    base_hi = [
        f"बिना लॉगिन के कभी भी स्थिति देखने के लिए अपनी विशिष्ट शिकायत आईडी ({complaint_code}) सुरक्षित रखें।",
    ]

    if status == "Pending":
        base_en.append("Your grievance is queued for ward-level AI clustering and municipal triage.")
        base_hi.append("आपकी शिकायत वार्ड-स्तरीय AI क्लस्टरिंग और नगर निगम समीक्षा के लिए कतार में है।")
    elif status == "Under Investigation":
        base_en.append("A municipal field team has been notified for site inspection and verification.")
        base_hi.append("स्थल निरीक्षण और सत्यापन के लिए नगर निगम की फील्ड टीम को सूचित कर दिया गया है।")
    else:
        base_en.append("This complaint is marked Resolved. Re-submit with this reference ID if the issue recurs.")
        base_hi.append("यह शिकायत निस्तारित (Resolved) चिह्नित है। समस्या दोबारा होने पर इस संदर्भ आईडी के साथ पुनः दर्ज करें।")

    cat_tips = {
        "water": (
            "If water appears muddy or smells like sewage, boil drinking water until ward lab clearance.",
            "यदि पानी मटमैला है या बदबू आ रही है, तो जांच पूरी होने तक उबालकर पानी पिएँ।",
        ),
        "electricity": (
            "Stay clear of sparking poles or fallen overhead wires and report emergency hazards to the feeder helpline.",
            "स्पार्किंग वाले खंभों या खुले तारों से दूर रहें और आपातकालीन स्थिति में बिजली हेल्पलाइन पर सूचित करें।",
        ),
        "drainage": (
            "Avoid walking through open manhole zones during waterlogging and keep storm-drain inlets clear of plastic.",
            "जलभराव के दौरान खुले मैनहोल वाले क्षेत्रों से बचें और नाली के मुहाने पर प्लास्टिक न जमा होने दें।",
        ),
        "roads": (
            "Use caution near deep potholes or waterlogged underpasses, especially during low-visibility hours.",
            "गहरे गड्ढों और जलभराव वाले अंडरपास के पास, विशेष रूप से रात में सावधानी बरतें।",
        ),
    }
    if category in cat_tips:
        base_en.append(cat_tips[category][0])
        base_hi.append(cat_tips[category][1])

    return {"en": base_en, "hi": base_hi}
