COMPOSE = docker compose --env-file .env.docker
COMPOSE_DEV = $(COMPOSE) -f docker-compose.yml -f docker-compose.dev.yml

.PHONY: up down dev logs logs-api logs-web seed clean help

up: ## Build images and start all services (db + api + web)
	$(COMPOSE) up -d --build
	@echo ""
	@echo "HeatOps is running:"
	@echo "  Web  -> http://localhost:3000"
	@echo "  API  -> http://localhost:3001"
	@echo "  DB   -> localhost:5432"

down: ## Stop all services
	$(COMPOSE) down

dev: ## Start only the database (run API + Web locally with npm run dev)
	$(COMPOSE_DEV) up -d db
	@echo ""
	@echo "Database is running on localhost:5432"
	@echo "Start the app locally with:  npm run dev"

logs: ## Stream logs from all services
	$(COMPOSE) logs -f

logs-api: ## Stream logs from the API service
	$(COMPOSE) logs -f api

logs-web: ## Stream logs from the Web service
	$(COMPOSE) logs -f web

seed: ## Re-seed the database (clears existing data)
	$(COMPOSE) exec api node dist/seed/seed.js

clean: ## Remove all containers, volumes, and locally built images
	$(COMPOSE) down -v --rmi local

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
	  | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

.DEFAULT_GOAL := help
