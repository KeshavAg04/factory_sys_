'use client'

import './globals.css'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Toaster } from 'react-hot-toast'
import {
  Boxes, ChevronDown, ChevronRight, ClipboardList, Factory, LayoutDashboard,
  LogOut, Menu, PanelLeftClose, PanelLeftOpen, ReceiptText, Truck, X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { canAccessDispatch, canAccessProduction, isDemoRole } from '@/lib/permissions'

const dashboard = { title: 'Dashboard', href: '/' }
const production = {
  title: 'Production', icon: Factory, links: [
    { title: 'Production Entry', href: '/production-entry' },
    { title: 'Recent Entries', href: '/recent-entries' },
    { title: 'Production Reports', href: '/reports' },
    { title: 'Monthly Labour Report', href: '/monthly-labour-report' },
  ],
}
const openingStock = { title: 'Opening Stock', href: '/opening-stock' }
const inventory = {
  title: 'Inventory', icon: Boxes, links: [
    { title: 'Inventory Dashboard', href: '/inventory' },
    openingStock,
    { title: 'Empty Bag Inward', href: '/empty-bag-inward' },
    { title: 'Factory Transfer', href: '/factory-transfer' },
    { title: 'Inventory Closing', href: '/inventory-closing' },
  ],
}
const dispatch = {
  title: 'Dispatch', icon: Truck, links: [
    { title: 'Dispatch Entry', href: '/dispatch' },
    { title: 'Recent Dispatch', href: '/recent-dispatch' },
    { title: 'Dispatch Reports', href: '/dispatch-reports' },
  ],
}
const sales = {
  title: 'Sales Adjustments', icon: ReceiptText, links: [
    { title: 'Credit / Debit Notes', href: '/credit-debit' },
    { title: 'Recent Credit / Debit', href: '/recent-credit-debit' },
    { title: 'Credit / Debit Reports', href: '/credit-debit-reports' },
  ],
}
const master = {
  title: 'Master Data', icon: ClipboardList, links: [
    { title: 'Bag Name Master', href: '/bag-name-master' },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState({ role: '', factory: '' })
  const [sessionRevision, setSessionRevision] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const pathname = usePathname()
  const router = useRouter()
  const { role, factory } = profile
  const demo = isDemoRole(role)
  const showProduction = canAccessProduction(role)
  const showDispatch = canAccessDispatch(role, factory)
  const groups = [
    ...(showProduction ? [production, demo ? { ...inventory, links: [openingStock] } : inventory] : []),
    ...(showDispatch ? [dispatch, sales] : []),
    ...(showProduction && !demo ? [master] : []),
  ]
  const activeGroup = groups.find(group => group.links.some(link => link.href === pathname))
  const activePage = activeGroup?.links.find(link => link.href === pathname)?.title ?? 'Dashboard'
  const showNavigation = pathname !== '/login' && Boolean(role)

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(error => {
        console.warn('KM Factory service worker could not register', error)
      })
    }
  }, [])

  useEffect(() => {
    let active = true
    let sequence = 0
    let currentUser: string | null | undefined

    async function loadProfile(userId?: string) {
      const request = ++sequence
      const { data } = userId
        ? await supabase.from('profiles').select('role,factory').eq('id', userId).single()
        : { data: null }
      if (!active || request !== sequence) return
      const next = { role: data?.role || '', factory: data?.factory || '' }
      localStorage.setItem('userFactory', next.factory)
      localStorage.setItem('userRole', next.role)
      setProfile(next)
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user.id ?? null
      if (event === 'SIGNED_OUT' || (currentUser !== undefined && currentUser !== nextUser)) {
        localStorage.removeItem('userRole')
        localStorage.removeItem('userFactory')
        setProfile({ role: '', factory: '' })
        setSessionRevision(value => value + 1)
      }
      currentUser = nextUser
      void loadProfile(session?.user.id)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!drawer) return
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const sidebar = sidebarRef.current
    sidebar?.querySelector<HTMLElement>('.app-drawer-close')?.focus()

    const handleDrawerKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawer(false)
      if (event.key !== 'Tab') return
      const items = Array.from(sidebar?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)') ?? [])
        .filter(item => item.getClientRects().length > 0)
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
        event.preventDefault()
        if (event.shiftKey) last?.focus()
        else first?.focus()
      }
    }
    window.addEventListener('keydown', handleDrawerKeys)
    return () => {
      window.removeEventListener('keydown', handleDrawerKeys)
      before?.focus()
    }
  }, [drawer])

  async function logout() {
    await supabase.auth.signOut()
    setDrawer(false)
    router.push('/login')
  }

  const closeDrawer = () => setDrawer(false)

  return (
    <html lang="en">
      <head>
        <title>KM Factory</title>
        <meta name="description" content="Production Management System" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
        <meta name="theme-color" content="#0f2347" />
      </head>
      <body>
        <Toaster position="top-right" toastOptions={{ className: 'erp-toast' }} />
        <div className={`app-frame ${showNavigation ? 'app-frame-with-nav' : ''} ${collapsed ? 'app-frame-compact' : ''}`}>
          {showNavigation && (
            <>
              {drawer && <button className="app-drawer-scrim" aria-label="Close navigation" onClick={closeDrawer} />}
              <aside id="app-navigation" ref={sidebarRef} className={`app-sidebar ${drawer ? 'app-sidebar-open' : ''}`}>
                <Link href="/" onClick={closeDrawer} className="app-brand" aria-label="KM Factory dashboard">
                  <Image className="app-brand-icon" src="/keshav-minerals-emblem.png" alt="" width={40} height={40} unoptimized />
                  <span className="app-nav-text"><strong>KM Factory</strong><small>Manufacturing ERP</small></span>
                </Link>
                <button className="app-drawer-close" aria-label="Close navigation" onClick={closeDrawer}><X size={21} /></button>
                <nav className="app-nav" aria-label="Main navigation">
                  <Link
                    href={dashboard.href}
                    onClick={closeDrawer}
                    className="app-nav-item"
                    aria-current={pathname === '/' ? 'page' : undefined}
                    title={dashboard.title}
                  >
                    <LayoutDashboard size={20} aria-hidden="true" /><span className="app-nav-text">{dashboard.title}</span>
                  </Link>
                  {groups.map(({ title, icon: Icon, links }) => {
                    const isActive = activeGroup?.title === title
                    const isOpen = openGroups[title] ?? isActive
                    return (
                      <div key={title}>
                        <button
                          type="button"
                          className={`app-nav-item ${isActive ? 'app-nav-group-active' : ''}`}
                          title={title}
                          aria-expanded={(!collapsed || drawer) && isOpen}
                          onClick={() => {
                            setOpenGroups(current => ({ ...current, [title]: collapsed && !drawer ? true : !isOpen }))
                            if (!drawer) setCollapsed(false)
                          }}
                        >
                          <Icon size={20} aria-hidden="true" />
                          <span className="app-nav-text">{title}</span>
                          <ChevronDown className={`app-nav-chevron app-nav-text ${isOpen ? 'app-nav-chevron-open' : ''}`} size={16} aria-hidden="true" />
                        </button>
                        {isOpen && (
                          <div className="app-nav-children">
                            {links.map(link => (
                              <Link key={link.href} href={link.href} onClick={closeDrawer} aria-current={pathname === link.href ? 'page' : undefined}>
                                {link.title}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </nav>
                <div className="app-sidebar-footer">
                  <button
                    type="button"
                    className="app-nav-item app-collapse"
                    onClick={() => setCollapsed(value => !value)}
                    title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  >
                    {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
                    <span className="app-nav-text">Collapse sidebar</span>
                  </button>
                </div>
              </aside>
              <header className="app-topbar">
                <button className="app-menu-button" aria-label="Open navigation" aria-controls="app-navigation" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={23} /></button>
                <div className="app-breadcrumb">
                  <Image className="app-mobile-brand" src="/keshav-minerals-emblem.png" alt="" width={24} height={24} unoptimized />
                  {activeGroup && <><span>{activeGroup.title}</span><ChevronRight size={15} aria-hidden="true" /></>}
                  <strong>{activePage}</strong>
                </div>
                <div className="app-account">
                  {demo && <span className="app-demo-badge">Demo mode</span>}
                  <span className="app-account-role">{factory || (role === 'Admin' ? 'Administrator' : role)}</span>
                  <button type="button" className="app-logout" onClick={logout}><LogOut size={17} aria-hidden="true" /><span>Sign out</span></button>
                </div>
              </header>
            </>
          )}
          <div className="app-content" key={sessionRevision}>{children}</div>
        </div>
      </body>
    </html>
  )
}
