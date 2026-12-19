import { Button, Group, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'

export default function MessageForm({ channelId }) {
  const form = useForm({
    mode: 'uncontrolled',
    initialValues: { body: '' },
  })

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <Group wrap="nowrap" align="end">
        <TextInput
          flex={1}
          label="Новое сообщение"
          placeholder="Введите сообщение..."
          disabled={!channelId}
          key={form.key('body')}
          {...form.getInputProps('body')}
        />
        <Button type="submit" disabled>Отправить</Button>
      </Group>
    </form>
  )
}
