-- Création des rôles et des bases EPITAPH. À exécuter une fois, en
-- superutilisateur, avec psql :
--
--   psql -v ON_ERROR_STOP=1 \
--        -v owner_password='…' -v api_password='…' \
--        -f deploy/postgres/bootstrap.sql
--
-- Script idempotent : il peut être relancé pour changer les mots de passe.
--
-- * epitaph_owner : propriétaire des bases et des tables, utilisé uniquement
--   pour les migrations (`epitaph-api migrate`) ;
-- * epitaph_api   : rôle de l'API en fonctionnement. Ne possède rien, n'a ni
--   SUPERUSER ni BYPASSRLS : la Row Level Security s'applique toujours.

SELECT format('CREATE ROLE epitaph_owner LOGIN PASSWORD %L', :'owner_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'epitaph_owner') \gexec
SELECT format('ALTER ROLE epitaph_owner LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB PASSWORD %L', :'owner_password') \gexec

SELECT format('CREATE ROLE epitaph_api LOGIN PASSWORD %L', :'api_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'epitaph_api') \gexec
SELECT format('ALTER ROLE epitaph_api LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB PASSWORD %L', :'api_password') \gexec

-- Une base par application. Ajouter ici les futures bases (learning…).
SELECT 'CREATE DATABASE epitaph_core OWNER epitaph_owner'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'epitaph_core') \gexec
SELECT 'CREATE DATABASE epitaph_studio OWNER epitaph_owner'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'epitaph_studio') \gexec

REVOKE ALL ON DATABASE epitaph_core, epitaph_studio FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE epitaph_core, epitaph_studio TO epitaph_owner;
GRANT CONNECT ON DATABASE epitaph_core, epitaph_studio TO epitaph_api;
