import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Switch
} from '@heroui/react'
import { toast } from '@renderer/components/base/toast'
import { updateSubTemplateInfo } from '@renderer/utils/ipc'
import { isValidInterval } from '@renderer/utils/interval'
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import SettingItem from '../base/base-setting-item'
import IntervalInput from '../base/interval-input'

const DEFAULT_INTERVAL = 1440

interface Props {
  item: ISubTemplateItem
  onSaved: () => void
  onClose: () => void
}

const InfoModal: React.FC<Props> = (props) => {
  const { item, onSaved, onClose } = props
  const { t } = useTranslation()
  const [values, setValues] = useState<ISubTemplateInfo>({
    name: item.name,
    url: item.url,
    autoUpdate: item.autoUpdate,
    interval: item.interval
  })
  const [saving, setSaving] = useState(false)
  const inputWidth = 'w-[400px] md:w-[400px] lg:w-[600px] xl:w-[800px]'
  const hasUrl = Boolean(values.url?.trim())
  const canSave =
    values.name.trim() !== '' && (!hasUrl || !values.autoUpdate || isValidInterval(values.interval))

  const onSave = async (): Promise<void> => {
    setSaving(true)
    try {
      await updateSubTemplateInfo(item.id, values)
      onSaved()
      onClose()
    } catch (e) {
      toast.error(String(e), t('subTemplate.error.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      backdrop="blur"
      size="5xl"
      classNames={{
        backdrop: 'top-[48px]',
        base: 'w-[600px] md:w-[600px] lg:w-[800px] xl:w-[1024px]'
      }}
      hideCloseButton
      isOpen={true}
      onOpenChange={onClose}
      scrollBehavior="inside"
    >
      <ModalContent>
        <ModalHeader className="flex app-drag">{t('profiles.editInfo.title')}</ModalHeader>
        <ModalBody>
          <SettingItem title={t('profiles.editInfo.name')}>
            <Input
              size="sm"
              className={inputWidth}
              value={values.name}
              onValueChange={(v) => setValues({ ...values, name: v })}
            />
          </SettingItem>
          <SettingItem title={t('subTemplate.info.url')}>
            <Input
              size="sm"
              className={inputWidth}
              value={values.url ?? ''}
              placeholder={t('subTemplate.info.urlPlaceholder')}
              onValueChange={(v) => setValues({ ...values, url: v })}
            />
          </SettingItem>
          {hasUrl && (
            <SettingItem title={t('profiles.editInfo.autoUpdate')}>
              <Switch
                size="sm"
                isSelected={values.autoUpdate ?? false}
                onValueChange={(v) =>
                  setValues({
                    ...values,
                    autoUpdate: v,
                    interval: values.interval ?? DEFAULT_INTERVAL
                  })
                }
              />
            </SettingItem>
          )}
          {hasUrl && values.autoUpdate && (
            <>
              <SettingItem title={t('profiles.editInfo.interval')}>
                <IntervalInput
                  className={inputWidth}
                  value={values.interval}
                  onChange={(v) => setValues({ ...values, interval: v })}
                />
              </SettingItem>
              <small className="mt-4 text-foreground-500">
                {t('subTemplate.info.autoUpdateHint')}
              </small>
            </>
          )}
        </ModalBody>
        <ModalFooter>
          <Button size="sm" variant="light" onPress={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            size="sm"
            color="primary"
            isDisabled={!canSave}
            isLoading={saving}
            onPress={onSave}
          >
            {t('common.save')}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}

export default InfoModal
