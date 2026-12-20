.PHONY: install develop build start lint test test-browser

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

test-browser:
	npm run test:browser
