import { Bell, CheckCheck } from 'lucide-react'
import { useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { EmptyState } from '../components/feedback/EmptyState'
import { LoadingSkeleton } from '../components/feedback/LoadingSkeleton'
import { QueryState } from '../components/feedback/QueryState'
import { Container } from '../components/layout/Container'
import { NotificationItem } from '../components/notifications/NotificationItem'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { PageBanner } from '../components/ui/PageBanner'
import { Pagination } from '../components/ui/Pagination'
import { useNotifications, useReadNotifications, useUnreadCount } from '../hooks/useNotifications'
import { getErrorMessage } from '../utils/errorMessages'
import { lostAccessIds } from '../utils/notifications'
import { describeUnread } from '../utils/unread'

/** Avisos (`/notifications`): o que outras pessoas mudaram nas viagens de quem está logado. */
export default function NotificationsPage() {
  const { user } = useAuth()
  const list = useNotifications()
  const unread = useUnreadCount(useLocation().pathname)
  const { markOne, markAll } = useReadNotifications()
  const failure = markOne.error ?? markAll.error
  const withoutAccess = lostAccessIds(list.items, user?.id)

  return (
    <>
      <PageBanner
        eyebrow="Novidades do grupo"
        title="Avisos"
        description="O que outras pessoas mudaram nas suas viagens."
      />
      <Container className="py-8 sm:py-12">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <QueryState
            isLoading={list.isLoading}
            isError={list.isError && list.items.length === 0}
            isEmpty={list.isEmpty}
            error={list.error}
            onRetry={() => void list.refetch()}
            loading={<LoadingSkeleton variant="list" count={3} label="Carregando avisos" />}
            empty={
              <EmptyState
                icon={Bell}
                plainIcon
                title="Nenhum aviso por aqui"
                description="Quando alguém do grupo mudar uma viagem sua, o aviso aparece aqui."
              />
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-body-md text-gray-dim">
                {unread > 0 ? describeUnread(unread) : 'Tudo lido'}
              </p>
              {unread > 0 && (
                <Button
                  variant="outline"
                  loading={markAll.isPending}
                  leftIcon={<CheckCheck aria-hidden="true" size={16} />}
                  onClick={() => {
                    markOne.reset()
                    markAll.mutate()
                  }}
                >
                  Marcar todos como lidos
                </Button>
              )}
            </div>

            {failure && <Alert variant="error">{getErrorMessage(failure)}</Alert>}

            <ul aria-label="Lista de avisos" className="flex flex-col gap-3">
              {list.items.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  userId={user?.id}
                  lostAccess={withoutAccess.has(notification.id)}
                  marking={markOne.isPending && markOne.variables === notification.id}
                  onRead={(id) => {
                    markAll.reset()
                    markOne.mutate(id)
                  }}
                />
              ))}
            </ul>

            <Pagination
              label="Paginação dos avisos"
              page={list.page}
              totalPages={list.meta?.totalPages}
              hasPrevious={list.hasPrevious}
              hasNext={list.hasNext}
              busy={list.isFetching}
              onPageChange={list.setPage}
            />
          </QueryState>
        </div>
      </Container>
    </>
  )
}
