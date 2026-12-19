import { useState } from 'react'
import { Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core'
import { hasLength, useForm } from '@mantine/form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../stores/authStore.js'
import useChatStore from '../stores/chatStore.js'
import mutateChannel from '../api/channels.js'
import cacheChannel from '../utils/channelCache.js'

const titles = { add: 'Добавить канал', rename: 'Переименовать канал', remove: 'Удалить канал' }

export default function ChannelModal({ channels, connected, onUnauthorized }) {
  const modal = useChatStore((state) => state.modal)
  const closeModal = useChatStore((state) => state.closeModal)
  const setCurrentChannelId = useChatStore((state) => state.setCurrentChannelId)
  const token = useAuthStore((state) => state.token)
  const queryClient = useQueryClient()
  const channel = channels.find(({ id }) => id === modal.channelId)
  const [error, setError] = useState(null)
  const form = useForm({
    initialValues: { name: channel?.name ?? '' },
    validate: {
      name: (value) => {
        const lengthError = hasLength({ min: 3, max: 20 }, 'От 3 до 20 символов')(value)
        if (lengthError) return lengthError
        return channels.some((item) => item.id !== modal.channelId
          && item.name.trim().toLowerCase() === value.trim().toLowerCase())
          ? 'Канал с таким именем уже существует'
          : null
      },
    },
  })
  const mutation = useMutation({
    mutationFn: (name) => mutateChannel({ type: modal.type, id: modal.channelId, name }, token),
    retry: false,
    networkMode: 'always',
    onSuccess: (result) => cacheChannel(queryClient, token, modal.type, result),
  })

  const submit = async (name) => {
    if (mutation.isPending || !connected) return
    if (modal.type !== 'add' && !channel?.removable) return
    setError(null)
    try {
      const result = await mutation.mutateAsync(name)
      if (useAuthStore.getState().token !== token) return
      if (modal.type === 'add') setCurrentChannelId(result.id)
      closeModal()
      queryClient.invalidateQueries({ queryKey: ['chat', token] })
    } catch (error) {
      if (useAuthStore.getState().token !== token) return
      if (error.status === 401) {
        onUnauthorized()
      } else {
        setError(error.message)
        if (error.status === 404) queryClient.invalidateQueries({ queryKey: ['chat', token] })
      }
    }
  }

  return (
    <Modal
      opened
      centered
      title={titles[modal.type]}
      onClose={() => { if (!mutation.isPending) closeModal() }}
      closeOnEscape={!mutation.isPending}
      closeOnClickOutside={!mutation.isPending}
      withCloseButton={!mutation.isPending}
      closeButtonProps={{ 'aria-label': 'Закрыть' }}
    >
      <form onSubmit={modal.type === 'remove'
        ? (event) => { event.preventDefault(); submit() }
        : form.onSubmit(({ name }) => submit(name.trim()))}>
        <Stack>
          {modal.type === 'remove' ? (
            <Text>Удалить канал «{channel?.name}» и все его сообщения?</Text>
          ) : (
            <TextInput
              label="Имя канала"
              name="name"
              required
              data-autofocus
              autoFocus
              readOnly={mutation.isPending}
              {...form.getInputProps('name')}
              onFocus={(event) => {
                form.getInputProps('name').onFocus?.(event)
                event.currentTarget.select()
              }}
            />
          )}
          {error && <Text c="red" role="alert">{error}</Text>}
          {!connected && <Text c="dimmed">Ожидаем восстановления соединения.</Text>}
          <Group justify="flex-end">
            <Button variant="default" onClick={closeModal} disabled={mutation.isPending}>
              Отменить
            </Button>
            <Button
              type="submit"
              color={modal.type === 'remove' ? 'red' : undefined}
              loading={mutation.isPending}
              disabled={!connected}
              data-autofocus={modal.type === 'remove' || undefined}
            >
              {modal.type === 'remove' ? 'Удалить' : 'Сохранить'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
