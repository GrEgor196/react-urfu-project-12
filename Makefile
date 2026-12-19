.PHONY: install develop build start lint test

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

test:
	npm test
