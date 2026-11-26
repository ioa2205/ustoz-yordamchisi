'use client'

import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react'
import type { TooltipPortalProps } from './TooltipPortal'

interface TooltipContextValue {
  hasProvider: boolean
  delayDuration: number
  PortalImpl: ComponentType<TooltipPortalProps> | null
  engage: () => void
}

const TooltipContext = createContext<TooltipContextValue | null>(null)

let cachedPortal: ComponentType<TooltipPortalProps> | null = null
let cachedProvider: ComponentType<{ children: ReactNode; delayDuration: number }> | null = null
let pendingLoad: Promise<void> | null = null

function loadTooltipPortal(onLoaded: () => void) {
  if (cachedPortal && cachedProvider) {
    onLoaded()
    return
  }
  pendingLoad ??= import('./TooltipPortal').then((mod) => {
    cachedPortal = mod.TooltipPortal
    cachedProvider = mod.TooltipPrimitiveProvider
  })
  void pendingLoad.then(onLoaded).catch(() => {})
}

/** Provides shared delay/skip behavior for nested `<Tooltip>` instances without loading Radix until first interaction. */
export function TooltipProvider({
  children,
  delayDuration = 300,
}: {
  children: ReactNode
  delayDuration?: number | undefined
}) {
  const [ready, setReady] = useState(() => Boolean(cachedPortal && cachedProvider))

  const engage = useCallback(() => {
    loadTooltipPortal(() => setReady(true))
  }, [])

  const value = useMemo<TooltipContextValue>(
    () => ({
      hasProvider: true,
      delayDuration,
      PortalImpl: ready ? cachedPortal : null,
      engage,
    }),
    [delayDuration, ready, engage],
  )

  const ProviderImpl = ready ? cachedProvider : null

  return (
    <TooltipContext.Provider value={value}>
      {ProviderImpl ? (
        <ProviderImpl delayDuration={delayDuration}>{children}</ProviderImpl>
      ) : (
        children
      )}
    </TooltipContext.Provider>
  )
}

interface ChildHandlers {
  ref?: Ref<HTMLElement>
  onPointerEnter?: (event: PointerEvent<HTMLElement>) => void
  onFocus?: (event: FocusEvent<HTMLElement>) => void
}

function assignRef(ref: Ref<HTMLElement> | undefined, node: HTMLElement | null) {
  if (!ref) return
  if (typeof ref === 'function') ref(node)
  else (ref as { current: HTMLElement | null }).current = node
}

/** Accessible hover/focus hint whose Radix portal loads lazily on first hover or focus. */
export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  className,
}: {
  content: ReactNode
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left' | undefined
  align?: 'start' | 'center' | 'end' | undefined
  className?: string | undefined
}) {
  const ctx = useContext(TooltipContext)
  const [localReady, setLocalReady] = useState(() => Boolean(cachedPortal))
  const nodeRef = useRef<HTMLElement | null>(null)
  const restoreFocusRef = useRef(false)

  const PortalImpl = ctx ? ctx.PortalImpl : localReady ? cachedPortal : null

  const engage = useCallback(() => {
    if (ctx) ctx.engage()
    else loadTooltipPortal(() => setLocalReady(true))
  }, [ctx])

  // If keyboard focus triggered the lazy mount, keep focus on the trigger once Radix wraps it.
  useLayoutEffect(() => {
    if (!PortalImpl || !restoreFocusRef.current) return
    restoreFocusRef.current = false
    const node = nodeRef.current
    if (node && document.activeElement !== node) {
      node.focus({ preventScroll: true })
    }
  }, [PortalImpl])

  // Clear pending focus restoration if the pointer moved away before mount.
  useEffect(() => {
    if (PortalImpl) return
    return () => {
      restoreFocusRef.current = false
    }
  }, [PortalImpl])

  if (!isValidElement(children)) {
    return <>{children}</>
  }

  const child = children as ReactElement<ChildHandlers>
  const origRef = child.props.ref
  const mergedRef = (node: HTMLElement | null) => {
    nodeRef.current = node
    assignRef(origRef, node)
  }

  if (PortalImpl) {
    return (
      <PortalImpl
        content={content}
        side={side}
        align={align}
        className={className}
        delayDuration={ctx?.delayDuration ?? 300}
        hasProvider={Boolean(ctx?.hasProvider)}
      >
        {cloneElement(child, { ref: mergedRef })}
      </PortalImpl>
    )
  }

  const origPointerEnter = child.props.onPointerEnter
  const origFocus = child.props.onFocus

  return cloneElement(child, {
    ref: mergedRef,
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      origPointerEnter?.(event)
      engage()
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      origFocus?.(event)
      restoreFocusRef.current = true
      engage()
    },
  })
}
