import sys

filepath = r'c:\Tahir\haiil-all\haiil-landing\gym-os-source\src\pages\Members.jsx'
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace("fetchWithFailover('/members/${member.id}'", "fetchWithFailover(`/members/${member.id}`")
content = content.replace("fetchWithFailover('/members/${member.id}/freeze'", "fetchWithFailover(`/members/${member.id}/freeze`")
content = content.replace("fetchWithFailover('/members/${planChangeModal.id}/plan'", "fetchWithFailover(`/members/${planChangeModal.id}/plan`")

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)
