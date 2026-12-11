import json

from debugger.root_cause_analyzer import RootCauseAnalyzer
from debugger.fix_recommender import FixRecommendationEngine


sample_error = r"""
Traceback (most recent call last):
  File "debugger/test_cases/sample_bug.py", line 14, in <module>
    print(service.get_user(3))
  File "debugger/test_cases/sample_bug.py", line 9, in get_user
    return users[user_id]
KeyError: 3
"""


print("\n========== STEP 1: ROOT CAUSE ANALYSIS ==========")

analyzer = RootCauseAnalyzer()
analysis_result = analyzer.analyze(sample_error)

print(json.dumps(
    analysis_result["root_cause_analysis"],
    indent=4
))


print("\n========== STEP 2: FIX RECOMMENDATION ==========")

fix_engine = FixRecommendationEngine()

fix_result = fix_engine.recommend_fix(analysis_result)

print(json.dumps(
    fix_result,
    indent=4
))


print("\n========== FIX RECOMMENDATION SUMMARY ==========")
print("Fix summary:", fix_result.get("fix_summary"))
print("Confidence:", fix_result.get("confidence"))
print("Requires more context:", fix_result.get("requires_more_context"))
print("Files to change:", fix_result.get("files_to_change"))
print("Recommended code:", fix_result.get("recommended_code"))
print("Tests:", fix_result.get("tests"))
