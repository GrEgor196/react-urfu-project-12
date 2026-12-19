# Чат (Slack)

[![hexlet-check](https://github.com/GrEgor196/react-urfu-project-12/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/GrEgor196/react-urfu-project-12/actions)

Напишите real-time приложение на React, используя AJAX, REST, websockets, React (с хуками) + Zustand + TanStack Query + @mantine/form

Учебный проект Хекслета: https://ru.hexlet.io/
Как это должно работать: https://files.hexlet.app/a/ose685


## Стек

- JavaScript, React, Vite
- Mantine
- React Router, `@mantine/form`
- Zustand с `persist`
- TanStack Query
- Socket.IO
- Сервер `@hexlet/chat-server`

## Установка

Требуется Node.js 22.20.0 (версия указана в `.node-version`) и npm.

```bash
git clone https://github.com/GrEgor196/react-urfu-project-12.git
cd react-urfu-project-12
make install
```

## Использование

Для разработки откройте два терминала. В первом запустите сервер:

```bash
make start
```

Во втором запустите Vite:

```bash
make develop
```

Откройте http://localhost:5002. Сервер работает на порту 5001;
Vite проксирует к нему `/api` и `/socket.io`.
До первой сборки сервер предоставляет API, но ещё не может отдавать фронтенд.

Проверка доступности API (без авторизации возможен ответ `401`):

```bash
curl -i http://localhost:5001/api/v1/channels
```

Проверка качества кода и сборка:

```bash
make lint
make test
make build
```

После сборки `make start` отдаёт приложение из `dist` на http://localhost:5001.

## Структура

```text
index.html
package.json
vite.config.js
Makefile
src/
├── index.jsx
├── init.jsx
├── App.jsx
├── api/
│   ├── login.js
│   └── chat.js
├── components/
│   ├── ProtectedRoute.jsx
│   ├── ChannelList.jsx
│   ├── MessageList.jsx
│   └── MessageForm.jsx
├── hooks/
│   └── useChatData.js
├── stores/
│   ├── authStore.js
│   └── chatStore.js
└── pages/
    ├── ChatPage.jsx
    ├── LoginPage.jsx
    └── NotFoundPage.jsx
```

`src/index.jsx` открывает Socket.IO-соединение, вызывает `init(socket)` и монтирует
приложение. Асинхронная функция из `src/init.jsx` принимает внешний сокет и
возвращает разметку с провайдером Mantine. Собственный CSS не используется.

Маршруты: `/` — главная страница, `/login` — форма входа,
остальные адреса — страница 404. Форма использует `useForm` из `@mantine/form`;
форма отправляет данные в `POST /api/v1/login`. При успешном входе токен и имя
пользователя сохраняются в Zustand и `localStorage` (ключ `hexlet-chat-auth`).
Пароль не сохраняется. Без токена главная страница перенаправляет на `/login`.
Кнопка «Выйти» очищает авторизацию и возвращает к форме входа.

Для проверки используйте имя пользователя `admin` и пароль `admin`.
Неверные данные, сетевые и серверные ошибки показываются в форме.
После перезагрузки страницы сохранённая авторизация восстанавливается.
При открытии чата выполняются `GET /api/v1/channels` и `GET /api/v1/messages`
с заголовком `Authorization: Bearer <token>`. Загрузкой и кешированием занимается
TanStack Query. Zustand хранит текущий канал; по умолчанию выбирается `general`,
а если его нет — первый доступный канал. Справа показываются только сообщения
выбранного канала. Форма нового сообщения пока не отправляет данные.

Во время загрузки показывается индикатор, при ошибке — кнопка повторной попытки.
Ответ `401` очищает авторизацию и возвращает к форме входа. Выход также очищает
кеш каналов и сообщений и сбрасывает выбранный канал.

Тесты в `__tests__/auth.test.jsx` проверяют вход, ошибки, блокировку повторной
отправки, восстановление сессии из `localStorage`, выход и защиту маршрута.
Тесты в `__tests__/chat.test.jsx` проверяют загрузку данных, выбор канала,
фильтрацию сообщений, ошибки и повторные запросы, а также очистку кеша.

## Деплой на Render

1. Отправьте ветку `setup-project` в GitHub и создайте Pull Request в `main`.
2. Зарегистрируйтесь или войдите на https://dashboard.render.com/ и подключите GitHub.
3. Выберите **New → Web Service** и репозиторий `GrEgor196/react-urfu-project-12`.
4. Укажите настройки:

| Поле | Значение |
| --- | --- |
| Name | `hexlet-chat-gregor` или другое доступное имя |
| Language / Runtime | `Node` |
| Branch | `setup-project` для первого деплоя; после слияния PR переключите на `main` |
| Root Directory | Оставьте пустым |
| Build Command | `npm ci && make build` |
| Start Command | `make start` |
| Instance Type | `Free` |
| Health Check Path | `/` |

5. Нажмите **Deploy Web Service** и дождитесь успешной сборки и запуска.
   Версия Node берётся из `.node-version`. Переменную `PORT` предоставляет Render.
6. Откройте выданный HTTPS-адрес: должна появиться страница **Hexlet Chat**.
7. Добавьте фактическую ссылку на приложение в начало этого README.

Если PR уже слит, сразу выбирайте ветку `main`. После первого деплоя проверьте,
что для дальнейших автоматических деплоев выбрана `main`.

Ссылка на приложение будет добавлена после деплоя; приложение пока не опубликовано.

Документация: [Web Services](https://render.com/docs/web-services),
[Free](https://render.com/docs/free). Бесплатный сервис засыпает после 15 минут
бездействия, поэтому первое открытие после простоя может занять около минуты.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
