import os, re
count = 0
for root, dirs, files in os.walk('c:/Tahir/haiil-all/haiil-user-app/src'):
    for f in files:
        if f.endswith('.js'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as file:
                lines = file.readlines()
            changed = False
            for i, line in enumerate(lines):
                if 'fetchWithFailover(\'' in line and '${' in line:
                    lines[i] = line.replace("fetchWithFailover('", "fetchWithFailover(`").replace("}')", "}`)").replace("}',", "}`,").replace("');", "`);")
                    changed = True
            
            if changed:
                count += 1
                with open(path, 'w', encoding='utf-8') as file:
                    file.writelines(lines)
print(f'Fixed {count} files.')
