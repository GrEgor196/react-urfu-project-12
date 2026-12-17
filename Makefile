.PHONY: install develop build start lint

install:
	npm ci

develop:
	npm run dev

build:
	npm run build

start:
	npm start

lint:
	npm run lint
