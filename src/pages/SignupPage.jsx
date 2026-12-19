import { useEffect, useRef, useState } from 'react'
import { Anchor, Button, Container, Paper, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { hasLength, matchesField, useForm } from '@mantine/form'
import { Link, useNavigate } from 'react-router'
import signup from '../api/signup.js'
import useAuthStore from '../stores/authStore.js'
import useLogout from '../hooks/useLogout.js'

export default function SignupPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((state) => state.setAuth)
  const logout = useLogout()
  const [error, setError] = useState(null)
  const active = useRef(false)
  const usernameInput = useRef(null)
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: { username: '', password: '', confirmPassword: '' },
    validate: {
      username: hasLength({ min: 3, max: 20 }, 'От 3 до 20 символов'),
      password: (value) => value.length >= 6 ? null : 'Не менее 6 символов',
      confirmPassword: (value, values) => value.length === 0
        ? 'Обязательное поле'
        : matchesField('password', 'Пароли должны совпадать')(value, values),
    },
  })

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  const handleSubmit = async ({ username, password }) => {
    if (form.submitting) return
    const sessionVersion = useAuthStore.getState().sessionVersion
    setError(null)
    try {
      const auth = await signup({ username: username.trim(), password })
      if (!active.current || useAuthStore.getState().sessionVersion !== sessionVersion) return
      logout()
      setAuth(auth)
      navigate('/', { replace: true })
    } catch (error) {
      if (!active.current || useAuthStore.getState().sessionVersion !== sessionVersion) return
      if (error.status === 409) {
        form.setFieldError('username', error.message)
        usernameInput.current?.focus()
        usernameInput.current?.select()
      } else {
        setError(error.message)
      }
    }
  }

  return (
    <Container component="main" size="xs" py="xl">
      <Paper withBorder p="xl" radius="md">
        <Stack>
          <Title order={1}>Регистрация</Title>
          <form noValidate onSubmit={(event) => form.onSubmit(handleSubmit)(event)}>
            <Stack>
              <TextInput
                ref={usernameInput}
                label="Имя пользователя"
                name="username"
                autoComplete="username"
                autoFocus
                required
                readOnly={form.submitting}
                key={form.key('username')}
                {...form.getInputProps('username')}
              />
              <PasswordInput
                label="Пароль"
                name="password"
                autoComplete="new-password"
                required
                readOnly={form.submitting}
                key={form.key('password')}
                {...form.getInputProps('password')}
              />
              <PasswordInput
                label="Подтвердите пароль"
                name="confirmPassword"
                autoComplete="new-password"
                required
                readOnly={form.submitting}
                key={form.key('confirmPassword')}
                {...form.getInputProps('confirmPassword')}
              />
              {error && <Text role="alert" c="red">{error}</Text>}
              <Button type="submit" loading={form.submitting}>Зарегистрироваться</Button>
            </Stack>
          </form>
          <Anchor component={Link} to="/login">Уже есть аккаунт? Войти</Anchor>
        </Stack>
      </Paper>
    </Container>
  )
}
