/* TERRAVEX GEKDIS v200 official / licensed source metadata registry. No book text is bundled. */
(function(root){
  if(!root || root.TERRAVEX_GEKDIS_REGISTRY_V200) return;
  root.TERRAVEX_GEKDIS_REGISTRY_V200 = {
  "schema": "terravex.global-engineering-knowledge-registry.v200",
  "version": "200.0.0",
  "title": "TERRAVEX Global Engineering Knowledge & Design Intelligence System",
  "policy": {
    "noBundledCopyrightedBooks": true,
    "officialLinksOnly": true,
    "codeSpecificRulesRequireClauseMapping": true,
    "numericDesignChecksRequireDedicatedVerifiedSolverAdapter": true,
    "conflictsMustBeSurfaced": true,
    "noAutomaticProfessionalApproval": true
  },
  "jurisdictions": [
    {
      "id": "BD",
      "label": "Bangladesh",
      "defaultCodeProfile": "BD-BNBC-2020",
      "notes": "Select only when the project is governed by Bangladesh requirements and the applicable authority confirms the governing provisions."
    },
    {
      "id": "US",
      "label": "United States",
      "defaultCodeProfile": "US-IBC-2024",
      "notes": "IBC adoption, edition and local amendments vary by state/city/authority."
    },
    {
      "id": "EU",
      "label": "European Union / EEA",
      "defaultCodeProfile": "EU-EUROCODE-SERIES",
      "notes": "The applicable national edition and National Annex / Nationally Determined Parameters must be identified."
    },
    {
      "id": "UK",
      "label": "United Kingdom",
      "defaultCodeProfile": "UK-LOCAL-REGULATIONS",
      "notes": "Confirm the project nation, current Building Regulations and applicable designated standards."
    },
    {
      "id": "AU",
      "label": "Australia",
      "defaultCodeProfile": "AU-NCC-AS",
      "notes": "Confirm NCC edition, state/territory variations and referenced Australian Standards."
    },
    {
      "id": "OTHER",
      "label": "Other / project-specific jurisdiction",
      "defaultCodeProfile": "CUSTOM-JURISDICTION",
      "notes": "Requires an authority-confirmed project code basis."
    }
  ],
  "codeProfiles": [
    {
      "id": "BD-BNBC-2020",
      "jurisdiction": "BD",
      "label": "Bangladesh National Building Code 2020",
      "sourceIds": [
        "SRC-BNBC-GAZETTE-2020",
        "SRC-HBRI-BNBC-LIBRARY"
      ],
      "profileType": "PRIMARY_CODE_CANDIDATE",
      "state": "OFFICIAL_SOURCE_REGISTERED_RULE_MAPPING_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "US-IBC-2024",
      "jurisdiction": "US",
      "label": "International Building Code 2024 (adoption must be verified)",
      "sourceIds": [
        "SRC-ICC-IBC-COPYRIGHT"
      ],
      "profileType": "MODEL_CODE_REFERENCE",
      "state": "LICENCE_AND_LOCAL_ADOPTION_CHECK_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "US-ASCE-7-22",
      "jurisdiction": "US",
      "label": "ASCE/SEI 7-22 · Loads and Associated Criteria",
      "sourceIds": [
        "SRC-ASCE-7"
      ],
      "profileType": "SUPPLEMENTARY_STANDARD",
      "state": "OFFICIAL_EDITION_REFERENCE_RULE_MAPPING_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "US-ACI-318-25",
      "jurisdiction": "US",
      "label": "ACI CODE-318-25 · Structural Concrete",
      "sourceIds": [
        "SRC-ACI-318"
      ],
      "profileType": "SUPPLEMENTARY_STANDARD",
      "state": "LICENSED_STANDARD_RULE_MAPPING_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "US-AISC-360-22",
      "jurisdiction": "US",
      "label": "ANSI/AISC 360-22 · Structural Steel Buildings",
      "sourceIds": [
        "SRC-AISC-360",
        "SRC-AISC-ERRATA"
      ],
      "profileType": "SUPPLEMENTARY_STANDARD",
      "state": "OFFICIAL_EDITION_AND_ERRATA_REVIEW_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "EU-EUROCODE-SERIES",
      "jurisdiction": "EU",
      "label": "EN Eurocodes · applicable national editions and annexes required",
      "sourceIds": [
        "SRC-EUROCODE-JRC",
        "SRC-EUROCODE-NATIONAL-ANNEX"
      ],
      "profileType": "PRIMARY_CODE_FAMILY_CANDIDATE",
      "state": "NATIONAL_ANNEX_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "UK-LOCAL-REGULATIONS",
      "jurisdiction": "UK",
      "label": "UK Building Regulations and designated standards",
      "sourceIds": [],
      "profileType": "PRIMARY_CODE_CANDIDATE",
      "state": "PROJECT_NATION_AND_CURRENT_EDITION_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "AU-NCC-AS",
      "jurisdiction": "AU",
      "label": "National Construction Code and applicable Australian Standards",
      "sourceIds": [],
      "profileType": "PRIMARY_CODE_CANDIDATE",
      "state": "EDITION_AND_STATE_VARIATION_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    },
    {
      "id": "GLOBAL-ISO-19650-DIS-2026",
      "jurisdiction": "OTHER",
      "label": "ISO/DIS 19650-1:2026 · draft information-management reference only",
      "sourceIds": [
        "SRC-ISO-DIS-19650-1"
      ],
      "profileType": "INFORMATION_MANAGEMENT_REFERENCE_NOT_BUILDING_DESIGN_CODE",
      "state": "DRAFT_NOT_PUBLISHED_FINAL_STANDARD",
      "rulePackStatus": "NOT_A_DESIGN_CODE",
      "requiresAuthorityConfirmation": false
    },
    {
      "id": "CUSTOM-JURISDICTION",
      "jurisdiction": "OTHER",
      "label": "Custom project code basis · source mapping required",
      "sourceIds": [],
      "profileType": "CUSTOM_PRIMARY_CODE",
      "state": "SOURCE_AND_AUTHORITY_DETAILS_REQUIRED",
      "rulePackStatus": "NO_EXECUTABLE_CODE_RULES_BUNDLED",
      "requiresAuthorityConfirmation": true
    }
  ],
  "sources": [
    {
      "id": "SRC-BNBC-GAZETTE-2020",
      "title": "Bangladesh National Building Code 2020 · Government Gazette",
      "publisher": "Government of Bangladesh · Ministry of Housing and Public Works",
      "sourceType": "OFFICIAL_GOVERNMENT_GAZETTE",
      "edition": "BNBC 2020",
      "url": "https://file-khulna.portal.gov.bd/uploads/880e314d-673b-4a59-8dc1-fc5d6157fc45/65c/af8/bc1/65caf8bc14470330273631.pdf",
      "rightsStatus": "OFFICIAL_GOVERNMENT_SOURCE_REVIEW_REQUIRED",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Official gazette record identified. Before rule extraction, verify applicable legal text, amendments and authority interpretation. The registry stores a link and metadata only."
    },
    {
      "id": "SRC-HBRI-BNBC-LIBRARY",
      "title": "HBRI Bangladesh National Building Code download library",
      "publisher": "Housing and Building Research Institute, Bangladesh",
      "sourceType": "OFFICIAL_GOVERNMENT_LIBRARY_PAGE",
      "edition": "BNBC 2020 Part 1 and Part 2 listed",
      "url": "https://hbri.portal.gov.bd/pages/static-pages/6922e02d933eb65569e25da9",
      "rightsStatus": "OFFICIAL_SOURCE_LINK_CONTENT_RIGHTS_TO_BE_CHECKED",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Official library page. Confirm current downloads and any subsequent amendments."
    },
    {
      "id": "SRC-ICC-IBC-COPYRIGHT",
      "title": "ICC Codes and Standards / IBC publication and rights information",
      "publisher": "International Code Council",
      "sourceType": "STANDARD_PUBLISHER_AND_RIGHTS_REFERENCE",
      "edition": "IBC edition must match local adoption",
      "url": "https://codes.iccsafe.org/content/PHXBC2024P1/copyright",
      "rightsStatus": "COPYRIGHTED_LICENCE_REQUIRED",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "IBC copyright and local amendment example. This source does not establish which edition a specific authority has adopted."
    },
    {
      "id": "SRC-ASCE-7",
      "title": "ASCE/SEI 7 standards portal",
      "publisher": "American Society of Civil Engineers",
      "sourceType": "OFFICIAL_STANDARD_PUBLISHER_REFERENCE",
      "edition": "ASCE/SEI 7-22 shown as current edition on checked page",
      "url": "https://www.asce.org/communities/institutes-and-technical-groups/structural-engineering-institute/asce-7-and-sei-standards",
      "rightsStatus": "COPYRIGHTED_LICENCE_REQUIRED",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Use only under applicable licence and confirmed project code basis."
    },
    {
      "id": "SRC-ACI-318",
      "title": "ACI CODE-318 Building Code Portal",
      "publisher": "American Concrete Institute",
      "sourceType": "OFFICIAL_STANDARD_PUBLISHER_REFERENCE",
      "edition": "ACI CODE-318-25 shown as released on checked portal",
      "url": "https://www.concrete.org/topicsinconcrete/318buildingcodeportal.aspx",
      "rightsStatus": "COPYRIGHTED_LICENCE_REQUIRED",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "No clause text, numerical limits or formulas are bundled in this registry."
    },
    {
      "id": "SRC-AISC-360",
      "title": "AISC 360 current standards page",
      "publisher": "American Institute of Steel Construction",
      "sourceType": "OFFICIAL_STANDARD_PUBLISHER_REFERENCE",
      "edition": "ANSI/AISC 360-22",
      "url": "https://www.aisc.org/aisc/publications/current-standards/aisc-360",
      "rightsStatus": "OFFICIAL_REFERENCE_COPYRIGHTED_STANDARD",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "The edition and applicable specification need to be confirmed against the project's authority and contract."
    },
    {
      "id": "SRC-AISC-ERRATA",
      "title": "AISC revisions and errata",
      "publisher": "American Institute of Steel Construction",
      "sourceType": "OFFICIAL_ERRATA_REFERENCE",
      "edition": "Errata/revisions page checked 2026-12-14",
      "url": "https://www.aisc.org/aisc/publications/revisions-and-errata/",
      "rightsStatus": "OFFICIAL_REFERENCE",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Check corrections and errata applicable to the selected edition before rule mapping."
    },
    {
      "id": "SRC-EUROCODE-JRC",
      "title": "European Commission JRC · Eurocodes overview",
      "publisher": "European Commission Joint Research Centre",
      "sourceType": "OFFICIAL_STANDARD_FAMILY_REFERENCE",
      "edition": "EN 1990 to EN 1999 family",
      "url": "https://eurocodes.jrc.ec.europa.eu/en-eurocodes/about-en-eurocodes",
      "rightsStatus": "OFFICIAL_INFORMATION_PAGE",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Use national implementation and relevant national annex for applicable parameters."
    },
    {
      "id": "SRC-EUROCODE-NATIONAL-ANNEX",
      "title": "JRC · Eurocodes national standards and National Annexes",
      "publisher": "European Commission Joint Research Centre",
      "sourceType": "OFFICIAL_NATIONAL_ANNEX_GUIDANCE",
      "edition": "National implementation varies by Member State",
      "url": "https://eurocodes.jrc.ec.europa.eu/en-eurocodes-implementation/national-standards",
      "rightsStatus": "OFFICIAL_INFORMATION_PAGE",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Nationally Determined Parameters and national annex selection must be resolved."
    },
    {
      "id": "SRC-ISO-DIS-19650-1",
      "title": "ISO/DIS 19650-1:2026 project page",
      "publisher": "International Organization for Standardization",
      "sourceType": "DRAFT_STANDARD_REFERENCE",
      "edition": "Edition 2 draft, under development on checked page",
      "url": "https://www.iso.org/standard/89703.html",
      "rightsStatus": "COPYRIGHTED_DRAFT_LICENCE_REQUIRED",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Draft only. Information-management reference; not a substitute for building design codes."
    },
    {
      "id": "SRC-AUTODESK-DXF-2025",
      "title": "Autodesk AutoCAD DXF Reference · ASCII DXF and general file structure",
      "publisher": "Autodesk",
      "sourceType": "CAD_FILE_FORMAT_TECHNICAL_REFERENCE",
      "edition": "AutoCAD DXF Reference 2025",
      "url": "https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-DXF/files/GUID-20172853-157D-4024-8E64-32F3BD64F883.htm",
      "rightsStatus": "OFFICIAL_TECHNICAL_REFERENCE",
      "contentBundled": false,
      "lastSourceCheck": "2026-12-14",
      "notes": "Describes DXF interchange/file structure, not architectural or structural design adequacy."
    }
  ],
  "builtinRulePack": {
    "id": "TVX-GENERIC-DRAWING-QA-BASELINE-v200",
    "classification": "GENERIC_DRAFTING_QA_NOT_CODE_CLAUSES",
    "active": true,
    "numericDesignRules": 0,
    "notes": "These checks identify drawing/evidence presentation candidates only. They are not requirements extracted from BNBC, IBC, ASCE, ACI, AISC, Eurocodes or textbooks and do not establish code compliance."
  }
};
})(typeof window !== "undefined" ? window : null);
