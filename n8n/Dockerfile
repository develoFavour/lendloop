# Railway (or any Docker host) build for the automation service.
#
# Required at deploy time:
#   - a volume mounted at /home/node/.n8n (persists the encryption key and credentials)
#   - the environment variables from ../.env.example (N8N_*, LENDLOOP_*)
#   - a public domain, with WEBHOOK_URL=https://<domain>/
FROM docker.n8n.io/n8nio/n8n:latest

ENV N8N_PORT=5678
EXPOSE 5678
