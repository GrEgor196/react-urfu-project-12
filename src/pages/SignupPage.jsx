import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { Anchor, Button, Container, Paper, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { hasLength, matchesField, useForm } from '@mantine/form'
import { Link, useNavigate } from 'react-router'
import signup from '../api/signup.js'
import useAuthStore from '../stores/authStore.js'
import useLogout from '../hooks/useLogout.js'
import { reportUnexpectedError } from '../monitoring.js'
import useAppStores from '../stores/StoresContext.js'

export default function SignupPage() {
  const { authStore } = useAppStores()
  const { t } = useTranslation()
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
      username: hasLength({ min: 3, max: 20 }, t('validation.nameLength', { min: 3, max: 20 })),
      password: (value) => value.length >= 6 ? null : t('validation.passwordLength', { min: 6 }),
      confirmPassword: (value, values) => value.length === 0
        ? t('validation.required')
        : matchesField('password', t('validation.passwordsMatch'))(value, values),
    },
  })

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  const handleSubmit = async ({ username, password }) => {
    if (form.submitting) return
    const sessionVersion = authStore.getState().sessionVersion
    setError(null)
    try {
      const auth = await signup({ username: username.trim(), password })
      if (!active.current || authStore.getState().sessionVersion !== sessionVersion) return
      logout()
      setAuth(auth)
      navigate('/', { replace: true })
    } catch (error) {
      reportUnexpectedError(error, { area: 'signup' })
      if (!active.current || authStore.getState().sessionVersion !== sessionVersion) return
      if (error.status === 409) {
        form.setFieldError('username', t(`errors.${error.code ?? 'unknown'}`))
        usernameInput.current?.focus()
        usernameInput.current?.select()
      } else {
        setError(error.code ?? 'unknown')
      }
    }
  }

  return (
    <Container component="main" size="xs" py="xl">
      <Paper withBorder p="xl" radius="md">
        <Stack>
          <Title order={1}>{t('auth.signup')}</Title>
          <form noValidate onSubmit={(event) => form.onSubmit(handleSubmit)(event)}>
            <Stack>
              <TextInput
                ref={usernameInput}
                label={t('auth.username')}
                name="username"
                autoComplete="username"
                autoFocus
                required
                withAsterisk={false}
                readOnly={form.submitting}
                key={form.key('username')}
                {...form.getInputProps('username')}
              />
              <PasswordInput
                visibilityToggleButtonProps={{ 'aria-label': t('auth.togglePassword') }}
                label={t('auth.password')}
                name="password"
                autoComplete="new-password"
                required
                withAsterisk={false}
                readOnly={form.submitting}
                key={form.key('password')}
                {...form.getInputProps('password')}
              />
              <PasswordInput
                visibilityToggleButtonProps={{ 'aria-label': t('auth.togglePassword') }}
                label={t('auth.confirmPassword')}
                name="confirmPassword"
                autoComplete="new-password"
                required
                withAsterisk={false}
                readOnly={form.submitting}
                key={form.key('confirmPassword')}
                {...form.getInputProps('confirmPassword')}
              />
              {error && <Text role="alert" c="red">{t(`errors.${error}`)}</Text>}
              <Button type="submit" loading={form.submitting}>{t('auth.register')}</Button>
            </Stack>
          </form>
          <Anchor component={Link} to="/login">{t('auth.loginLink')}</Anchor>
        </Stack>
      </Paper>
    </Container>
  )
}
