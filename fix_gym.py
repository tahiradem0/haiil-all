import re
import sys

filepath = r'c:\Tahir\haiil-all\haiil-landing\gym-os-source\src\context\GymContext.jsx'

with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Replace any broken fetchWithFailover(/members/... or fetchWithFailover('/members/...
def replacer(m):
    url_body = m.group(1)
    # Strip any trailing quote
    if url_body.endswith("'") or url_body.endswith('"'):
        url_body = url_body[:-1]
    
    end_char = m.group(2)
    return f"fetchWithFailover(`{url_body}`{end_char}"

content = re.sub(r"fetchWithFailover\([\'\/]?(/(?:members|admin|auth)[^\,\)]*?)[\'\"]?(\, \{|\))", replacer, content)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)
print("Done")
