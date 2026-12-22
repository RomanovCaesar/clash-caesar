import {
  Button,
  Card,
  CardBody,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Tooltip
} from '@heroui/react'
import BaseConfirmModal from '@renderer/components/base/base-confirm-modal'
import { toast } from '@renderer/components/base/toast'
import { IoMdMore, IoMdRefresh } from 'react-icons/io'
import dayjs from '@renderer/utils/dayjs'
import React, { Key, useState } from 'react'
import { mihomoHotReloadConfig, removeSubTemplate, updateSubTemplate } from '@renderer/utils/ipc'
import { useTranslation } from 'react-i18next'
import EditorModal from './editor-modal'
import InfoModal from './info-modal'

interface Props {
  // 内置模版没有 item
  item?: ISubTemplateItem
  id: string
  name: string
  variant: SubTemplateVariant
  isGlobal: boolean
  onSetGlobal: () => Promise<void>
  onChanged: () => void
}

const TemplateItem: React.FC<Props> = (props) => {
  const { item, id, name, variant, isGlobal, onSetGlobal, onChanged } = props
  const { t } = useTranslation()
  const builtin = !item
  const [openEditor, setOpenEditor] = useState(false)
  const [openInfo, setOpenInfo] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [confirmUpdate, setConfirmUpdate] = useState(false)

  const onUpdate = async (overwriteEdited: boolean): Promise<void> => {
    setUpdating(true)
    try {
      await updateSubTemplate(id, overwriteEdited)
    } catch (e) {
      toast.error(String(e), t('subTemplate.error.updateFailed'))
    } finally {
      setUpdating(false)
      onChanged()
    }
  }

  const onMenuAction = async (key: Key): Promise<void> => {
    try {
      switch (key) {
        case 'edit':
          setOpenEditor(true)
          break
        case 'info':
          setOpenInfo(true)
          break
        case 'set-global':
          await onSetGlobal()
          break
        case 'delete':
          await removeSubTemplate(id)
          onChanged()
          await mihomoHotReloadConfig()
          break
      }
    } catch (e) {
      toast.error(String(e))
    }
  }

  const menuItems = [
    { key: 'edit', label: builtin ? t('subTemplate.menu.view') : t('subTemplate.menu.edit') },
    ...(builtin ? [] : [{ key: 'info', label: t('profiles.editInfo.title') }]),
    ...(isGlobal ? [] : [{ key: 'set-global', label: t('subTemplate.menu.setGlobal') }]),
    ...(builtin ? [] : [{ key: 'delete', label: t('common.delete') }])
  ]

  return (
    <div className="grid col-span-1">
      {openEditor && (
        <EditorModal
          id={id}
          name={name}
          readOnly={builtin}
          variant={builtin ? variant : undefined}
          onClose={() => {
            setOpenEditor(false)
            onChanged()
          }}
        />
      )}
      {openInfo && item && (
        <InfoModal item={item} onSaved={onChanged} onClose={() => setOpenInfo(false)} />
      )}
      <BaseConfirmModal
        isOpen={confirmUpdate}
        title={t('subTemplate.update.confirmTitle')}
        content={t('subTemplate.update.confirmContent')}
        onCancel={() => setConfirmUpdate(false)}
        onConfirm={() => {
          setConfirmUpdate(false)
          onUpdate(true)
        }}
      />
      <Card
        as="div"
        fullWidth
        className="cursor-pointer"
        onDoubleClick={(e) => {
          if ((e.target as Element)?.closest('button, [role="menu"], [role="menuitem"]')) return
          setOpenEditor(true)
        }}
      >
        <CardBody>
          <div className="flex justify-between h-[32px]">
            <h3
              title={name}
              className="text-ellipsis whitespace-nowrap overflow-hidden text-md font-bold leading-[32px] text-foreground"
            >
              {name}
            </h3>
            <div className="flex">
              {item?.url && (
                <Tooltip placement="left" content={dayjs(item.updated).fromNow()}>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="light"
                    color="default"
                    isDisabled={updating}
                    onPress={() => (item.edited ? setConfirmUpdate(true) : onUpdate(false))}
                  >
                    <IoMdRefresh
                      color="default"
                      className={`text-[24px] ${updating ? 'animate-spin' : ''}`}
                    />
                  </Button>
                </Tooltip>
              )}
              <Dropdown>
                <DropdownTrigger>
                  <Button isIconOnly size="sm" variant="light" color="default">
                    <IoMdMore color="default" className="text-[24px]" />
                  </Button>
                </DropdownTrigger>
                <DropdownMenu onAction={onMenuAction}>
                  {menuItems.map((menu) => (
                    <DropdownItem
                      key={menu.key}
                      color={menu.key === 'delete' ? 'danger' : 'default'}
                      className={menu.key === 'delete' ? 'text-danger' : ''}
                    >
                      {menu.label}
                    </DropdownItem>
                  ))}
                </DropdownMenu>
              </Dropdown>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {builtin && (
                <Chip size="sm" variant="bordered">
                  {t('subTemplate.labels.builtin')}
                </Chip>
              )}
              {isGlobal && (
                <Chip size="sm" variant="flat" color="primary">
                  {t('subTemplate.labels.global')}
                </Chip>
              )}
              {item?.url && item.edited && (
                <Chip size="sm" variant="flat" color="warning">
                  {t('subTemplate.labels.edited')}
                </Chip>
              )}
            </div>
            {item && <small>{dayjs(item.updated).fromNow()}</small>}
          </div>
        </CardBody>
      </Card>
    </div>
  )
}

export default TemplateItem
