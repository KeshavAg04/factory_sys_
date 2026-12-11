'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { getUserProfile } from '@/lib/getUserRole'
import { isDadiFactory, isDemoRole, isMobileDevice } from '@/lib/permissions'
import { supabase } from '@/lib/supabase'

type Profile = NonNullable<Awaited<ReturnType<typeof getUserProfile>>>

type Props = {
  allowedRoles: string[]
  allowDadiFactory?: boolean
  children: ReactNode | ((profile: Profile) => ReactNode)
}

export default function RoleGuard({ allowedRoles, allowDadiFactory = false, children }: Props) {
  const router = useRouter()
  const roles = allowedRoles.join(',')
  const [authorized, setAuthorized] = useState<{ roles: string; allowDadiFactory: boolean; profile: Profile }>()

  useEffect(() => {
    let active = true

    async function checkAccess() {
      try {
        const profile = await getUserProfile()
        if (!active) return

        const role = profile?.role
        if (!profile || !role) {
          router.replace('/login')
          return
        }

        if (role === 'accounts' && isMobileDevice(navigator.userAgent)) {
          await supabase.auth.signOut()
          if (active) {
            window.alert('Accounts users can access the ERP only from desktop devices.')
            router.replace('/login')
          }
          return
        }

        const allowed = roles.split(',')
        const dadiAccess = allowDadiFactory && role === 'production' && isDadiFactory(profile.factory || '')
        const demoAccess = isDemoRole(role) && allowed.includes('demo')
        if (allowed.includes(role) || dadiAccess || demoAccess) {
          setAuthorized({ roles, allowDadiFactory, profile })
        } else {
          router.replace('/')
        }
      } catch {
        if (active) router.replace('/login')
      }
    }

    void checkAccess()
    return () => { active = false }
  }, [router, roles, allowDadiFactory])

  if (authorized?.roles !== roles || authorized.allowDadiFactory !== allowDadiFactory) {
    return <div className="p-10" role="status">Loading...</div>
  }

  return <>{typeof children === 'function' ? children(authorized.profile) : children}</>
}
