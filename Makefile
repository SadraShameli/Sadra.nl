# The project folder stays the root, where .env is.
COMPOSE := docker compose --project-directory . -f docker/docker-compose.yml

.PHONY: help install up down restart reset pgadmin logs status dev build info clean clean-all

help:
	@echo "Sadra.nl Docker & Development Commands"
	@echo ""
	@echo "Setup:"
	@echo "  make install           - First-time setup: .env, deps, Postgres, schema (db:push)"
	@echo ""
	@echo "Docker Commands:"
	@echo "  make up                - Start the database + dev server"
	@echo "  make down              - Stop containers"
	@echo "  make restart           - Restart containers"
	@echo "  make reset             - Delete the local database, after a question"
	@echo "  make pgadmin           - Start pgAdmin beside the database"
	@echo "  make logs              - View PostgreSQL logs"
	@echo "  make status            - Show container status"
	@echo ""
	@echo "Development Commands:"
	@echo "  make dev               - Start dev server (bun run dev)"
	@echo "  make build             - Build for production"
	@echo "  make info              - Show files, containers and variable names"
	@echo "  make clean             - Delete the .next folder"
	@echo "  make clean-all         - reset and clean, after a question"
	@echo ""
	@echo "Quick Setup:"
	@echo "  make install && make dev"
	@echo ""

install:
	@if [ ! -f .env ]; then cp .env.example .env && echo "Created .env from .env.example"; fi
	bun install
	@echo "Starting PostgreSQL..."
	$(COMPOSE) up -d --wait database
	@$(COMPOSE) exec -T database psql -U sadra -d postgres -c "ALTER ROLE sadra WITH PASSWORD 'sadra';" >/dev/null 2>&1 || true
	@set -a && . ./.env && set +a && \
		url="$${DATABASE_URL%%\?*}" && \
		db="$${url##*/}" && \
		db="$${db%%$$'\r'}" && \
		{ [ -n "$$db" ] || { echo "Set DATABASE_URL in .env first."; exit 1; }; } && \
		$(COMPOSE) exec -T database psql -U sadra -d postgres -tc "SELECT 1 FROM pg_database WHERE datname = '$$db'" | grep -q 1 || \
		$(COMPOSE) exec -T database psql -U sadra -d postgres -c "CREATE DATABASE \"$$db\";"
	@echo "Applying database schema (drizzle push)..."
	bun run db:push
	@echo ""
	@echo "Install complete. DATABASE_URL database is ready. Run: make dev  (or make up for Postgres + dev)"

up:
	@echo "Starting PostgreSQL..."
	$(COMPOSE) up -d --wait database
	@echo "Starting dev server..."
	bun run dev

down:
	@echo "Stopping containers..."
	$(COMPOSE) --profile pgadmin down
	@echo "Containers stopped"

restart:
	@echo "Restarting PostgreSQL..."
	$(COMPOSE) --profile pgadmin down
	$(COMPOSE) up -d --wait database
	@echo "PostgreSQL restarted"

reset:
	@printf 'This deletes the local database and everything in it. Type yes to go on: '
	@read -r answer; [ "$$answer" = yes ] || { echo "Nothing was deleted."; exit 1; }
	$(COMPOSE) --profile pgadmin down --volumes
	@echo "Database deleted. Run 'make install' to make an empty one"

pgadmin:
	$(COMPOSE) up -d pgadmin
	@echo "pgAdmin is on http://$$($(COMPOSE) port pgadmin 80)"
	@echo "  Login:    admin@example.com / admin_password"
	@echo "  Database: host database, port 5432, user sadra, password sadra"

logs:
	@echo "PostgreSQL logs (press Ctrl+C to exit):"
	$(COMPOSE) logs -f database

status:
	@echo "Container Status:"
	@$(COMPOSE) --profile pgadmin ps

dev:
	@echo "Starting dev server..."
	bun run dev

build:
	@echo "Building for production..."
	bun run build

info:
	@echo "Current Configuration:"
	@echo ""
	@echo "Files:"
	@ls -lah docker/docker-compose.yml .env .env.local Makefile 2>/dev/null | awk '{print "  " $$9 " (" $$5 ")"}'
	@echo ""
	@echo "Docker Containers:"
	@$(COMPOSE) --profile pgadmin ps --all
	@echo ""
	@echo "Environment Variables:"
	@grep -v '^#' .env | grep -v '^$$' | sed 's/=.*/=/g' | sed 's/^/  /'
	@echo ""

clean:
	@echo "Cleaning up..."
	rm -rf .next
	@echo "Cleaned .next directory"

clean-all: reset clean
	@echo "Full cleanup complete"
