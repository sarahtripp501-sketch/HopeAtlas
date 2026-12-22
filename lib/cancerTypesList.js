// Shared list of cancer types and the search matcher used by both the
// quick-start flow on Home and the full Profile page.
//
// Based on the NCI's list of cancer types. Not exhaustive of every rare
// subtype, which is why "Other" always stays available as free text.
import { DIAGNOSIS_ALIASES } from "./diagnosisAliases";

export const CANCER_TYPES = [
  "Adrenal cortical carcinoma",
  "Anal cancer",
  "Appendix cancer",
  "Bile duct cancer (cholangiocarcinoma)",
  "Bladder cancer",
  "Bone cancer",
  "Brain tumor - Glioblastoma",
  "Brain tumor - Meningioma",
  "Brain tumor - Medulloblastoma",
  "Breast cancer",
  "Carcinoma of unknown primary",
  "Cervical cancer",
  "Chordoma",
  "Colorectal cancer",
  "Endometrial (uterine) cancer",
  "Esophageal cancer",
  "Ewing sarcoma",
  "Gallbladder cancer",
  "Gastric (stomach) cancer",
  "Gastrointestinal stromal tumor (GIST)",
  "Head and neck cancer",
  "Kidney (renal cell) cancer",
  "Laryngeal cancer",
  "Leukemia - Acute lymphoblastic (ALL)",
  "Leukemia - Acute myeloid (AML)",
  "Leukemia - Chronic lymphocytic (CLL)",
  "Leukemia - Chronic myeloid (CML)",
  "Liver cancer",
  "Lung cancer - Non-small cell",
  "Lung cancer - Small cell",
  "Lymphoma - Hodgkin",
  "Lymphoma - Non-Hodgkin",
  "Melanoma",
  "Mesothelioma",
  "Multiple myeloma",
  "Myelodysplastic syndrome (MDS)",
  "Myeloproliferative neoplasm",
  "Neuroblastoma",
  "Neuroendocrine tumor",
  "Oral cancer",
  "Ovarian cancer",
  "Pancreatic cancer",
  "Penile cancer",
  "Prostate cancer",
  "Retinoblastoma",
  "Rhabdomyosarcoma",
  "Sarcoma - Osteosarcoma",
  "Sarcoma - Soft tissue",
  "Skin cancer - Basal cell carcinoma",
  "Skin cancer - Squamous cell carcinoma",
  "Testicular cancer",
  "Thymoma",
  "Thyroid cancer",
  "Uterine sarcoma",
  "Vaginal cancer",
  "Vulvar cancer",
  "Wilms tumor (nephroblastoma)",
].sort();

// True if a cancer type matches what the person typed, either directly or
// through an alias (for example "GBM" matches Glioblastoma).
export function typeMatchesQuery(typeName, query) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return true;
  const name = typeName.toLowerCase();
  if (name.includes(q)) return true;

  for (const alias in DIAGNOSIS_ALIASES) {
    if (!(alias.includes(q) || q.includes(alias))) continue;
    const replacements = DIAGNOSIS_ALIASES[alias];
    if (replacements.some((r) => name.includes(r))) return true;
  }
  return false;
}