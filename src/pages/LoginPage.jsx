import { useTranslation } from 'react-i18next'
import { Anchor, Button, Container, Paper, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import login from '../api/login.js'
import useAuthStore from '../stores/authStore.js'
import { reportUnexpectedError } from '../monitoring.js'
import useAppStores from '../stores/StoresContext.js'

export default function LoginPage() {
  const { authStore } = useAppStores()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setAuth = useAuthStore((state) => state.setAuth)
  const [error, setError] = useState(null)
  const active = useRef(false)

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      username: '',
      password: '',
    },
  })

  const handleSubmit = async (values) => {
    if (form.submitting) return
    const sessionVersion = authStore.getState().sessionVersion
    setError(null)
    try {
      const auth = await login(values)
      if (!active.current || authStore.getState().sessionVersion !== sessionVersion) return
      setAuth(auth)
      navigate('/', { replace: true })
    } catch (error) {
      reportUnexpectedError(error, { area: 'login' })
      if (!active.current || authStore.getState().sessionVersion !== sessionVersion) return
      setError(error.code ?? 'unknown')
    }
  }

  return (
    <Container component="main" size="xs" py="xl">
      <Paper withBorder p="xl" radius="md">
        <Stack>
          <Title order={1}>{t('auth.login')}</Title>
          <form onSubmit={(event) => form.onSubmit(handleSubmit)(event)}>
            <Stack>
              <TextInput
                label={t('auth.nickname')}
                name="username"
                autoComplete="username"
                autoFocus
                required
                withAsterisk={false}
                disabled={form.submitting}
                key={form.key('username')}
                {...form.getInputProps('username')}
              />
              <PasswordInput
                visibilityToggleButtonProps={{ 'aria-label': t('auth.togglePassword') }}
                label={t('auth.password')}
                name="password"
                autoComplete="current-password"
                required
                withAsterisk={false}
                disabled={form.submitting}
                key={form.key('password')}
                {...form.getInputProps('password')}
              />
              {error && <Text c="red" role="alert">{t(`errors.${error}`)}</Text>}
              <Button type="submit" loading={form.submitting}>{t('auth.login')}</Button>
            </Stack>
          </form>
          <Anchor component={Link} to="/signup">{t('auth.signup')}</Anchor>
        </Stack>
      </Paper>
    </Container>
  )
}
