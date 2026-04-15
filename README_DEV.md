# Developpement local (sans Node)

Ce projet est volontairement construit sans Node.js pour permettre un dev simple avec Python.

## Pre-requis
1. Python 3.10+ installe.
2. Navigateur moderne (Chrome/Edge/Firefox recents).

## Lancer en HTTP (rapide)
```powershell
python .\dev_server.py --host localhost --port 8000
```
Puis ouvrir: http://localhost:8000

Note: pour DuckDB-WASM/Parquet, utiliser HTTPS des que possible.

## Lancer en HTTPS (recommande)
1. Generer un certificat local:
```powershell
python .\generate_dev_cert.py
```

2. Telecharger les assets DuckDB-WASM en local:
```powershell
python .\download_duckdb_assets.py
```

3. Lancer le serveur HTTPS:
```powershell
python .\dev_server.py --https --host localhost --port 8443 --cert .\certs\localhost.pem --key .\certs\localhost-key.pem
```
Puis ouvrir: https://localhost:8443

4. Si le navigateur avertit sur le certificat, importer `certs/dev-ca.pem` comme autorite de confiance locale pour les tests.

## Certificat local sur Windows
Pour enlever l avertissement rouge dans Edge/Chrome, importer `certs/dev-ca.pem` dans le magasin `Trusted Root Certification Authorities` de l utilisateur courant ou de la machine.

Option PowerShell/Windows:
```powershell
Import-Certificate -FilePath .\certs\dev-ca.pem -CertStoreLocation Cert:\CurrentUser\Root
```

Puis fermer et rouvrir le navigateur avant de retester `https://localhost:8443`.

## Verification DuckDB-WASM
1. Ouvrir l application.
2. Dans le panneau de gauche, cliquer sur "Tester DuckDB-WASM".
3. Verifier que le resultat affiche une ligne avec `duckdb-wasm-ready`.

## A propos de GitHub Pages
1. L hebergement de production est statique.
2. Le flux de donnees sera simule via des fichiers statiques (manifest + datasets).
3. Le serveur Python est uniquement pour le developpement local.
