import { ChevronDownIcon, ChevronUpIcon } from '@chakra-ui/icons'
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Center,
  Circle,
  Divider,
  Flex,
  IconButton,
  Link,
  SlideFade,
  Spinner,
  Stack,
  Tag,
  Text,
  useBreakpointValue,
  VStack,
} from '@chakra-ui/react'
import type { AssetId } from '@shapeshiftoss/caip'
import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'
import relativeTime from 'dayjs/plugin/relativeTime'
import { getChainflipId } from 'queries/chainflip/assets'
import { useChainflipQuoteQuery } from 'queries/chainflip/quote'
import { useChainflipStatusQuery } from 'queries/chainflip/status'
import type { ChainflipSwapStatus } from 'queries/chainflip/types'
import { useMarketDataByAssetIdQuery } from 'queries/marketData'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FaArrowUpRightFromSquare } from 'react-icons/fa6'
import { useNavigate, useSearchParams } from 'react-router'
import { useAssetById } from 'store/assets'
import { Amount } from 'components/Amount/Amount'
import { CopyButton } from 'components/CopyButton/CopyButton'
import { QRCode } from 'components/QRCode/QRCode'
import { bnOrZero, fromBaseUnit } from 'lib/bignumber/bignumber'
import { mixpanel, MixPanelEvent } from 'lib/mixpanel'
import { getSwapSession, getSwapSessionMismatches } from 'lib/swapSession'
import { getChainflipStatusConfig } from 'lib/utils/chainflip'

import { AssetIcon } from '../AssetIcon'
import { StatusStepper } from './components/StatusStepper'

const CHAINFLIP_EXPLORER_BASE_URL = import.meta.env.VITE_CHAINFLIP_EXPLORER_BASE_URL

dayjs.extend(duration)
dayjs.extend(relativeTime)

const pendingSlideFadeSx = { position: 'absolute', top: 0, left: 0, right: 0 } as const
const linkHoverSx = { color: 'blue.600' }
const slideFadeSx = { transitionProperty: 'all', transitionDuration: '0.3s' }
const cardHeaderSx = {
  bg: 'background.surface.raised.base',
  display: 'flex',
  justifyContent: 'center',
  gap: 1,
  borderTopRadius: 'xl',
  fontSize: 'sm',
  py: 2,
}

const AddressInput = ({
  address,
  ariaLabel,
  minTruncationLength,
}: {
  address: string
  ariaLabel: string
  minTruncationLength: number | Partial<Record<'base' | 'sm' | 'md' | 'lg' | 'xl', number>>
}) => {
  const [isExpanded, setIsExpanded] = useState(false)
  const handleToggle = useCallback(() => setIsExpanded(prev => !prev), [])

  const resolvedMinTruncationLength =
    useBreakpointValue(
      typeof minTruncationLength === 'number' ? { base: minTruncationLength } : minTruncationLength,
    ) ?? (typeof minTruncationLength === 'number' ? minTruncationLength : address.length)

  const visibleChars = Math.max(0, resolvedMinTruncationLength - 1)
  const headLength = Math.ceil((visibleChars * 4) / 7)
  const tailLength = visibleChars - headLength
  const canTruncate = address.length > resolvedMinTruncationLength
  const tail = tailLength > 0 ? address.slice(-tailLength) : ''
  const truncated = canTruncate ? `${address.slice(0, headLength)}…${tail}` : address

  return (
    <Flex
      alignItems='center'
      bg='background.input.base'
      borderWidth={2}
      borderColor='border.input'
      borderRadius='xl'
    >
      {isExpanded ? (
        <Text flex={1} py={2} pl={4} wordBreak='break-all' fontFamily='mono' minWidth={0}>
          {address}
        </Text>
      ) : (
        <Text flex={1} py={2} pl={4} whiteSpace='nowrap' fontFamily='mono' minWidth={0}>
          {truncated}
        </Text>
      )}
      <Flex alignItems='center' flexShrink={0}>
        {canTruncate && (
          <IconButton
            size='sm'
            variant='ghost'
            aria-label={isExpanded ? 'Collapse address' : 'Expand address'}
            icon={isExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
            onClick={handleToggle}
          />
        )}
        <CopyButton text={address} ariaLabel={ariaLabel} />
      </Flex>
    </Flex>
  )
}

const IdleSwapCardBody = ({
  swapData,
  sellAssetId,
  buyAssetId,
  sellAmountCryptoPrecision,
  buyAmountCryptoPrecision,
  estimatedExpiryTime,
  isStatusLoading,
  isExpired,
}: {
  swapData: { address: string; channelId?: number }
  sellAssetId: AssetId
  buyAssetId: AssetId
  sellAmountCryptoPrecision: string
  buyAmountCryptoPrecision: string
  estimatedExpiryTime?: string
  isStatusLoading: boolean
  isExpired?: boolean
}) => {
  const sellAsset = useAssetById(sellAssetId)
  const buyAsset = useAssetById(buyAssetId)
  const qrCodeIcon = useMemo(() => <AssetIcon assetId={sellAssetId} size='xs' />, [sellAssetId])

  if (!(sellAsset && buyAsset)) return null

  return (
    <CardBody
      display='flex'
      // eslint-disable-next-line react-memo/require-usememo
      flexDir={{ base: 'column-reverse', md: 'row-reverse' }}
      gap={6}
    >
      <Flex
        flexDir='column'
        gap={4}
        // eslint-disable-next-line react-memo/require-usememo
        alignItems={{ base: 'center', md: 'stretch' }}
      >
        {!isExpired && (
          <Box bg='white' p={4} borderRadius='xl'>
            <QRCode content={swapData.address || ''} width={150} icon={qrCodeIcon} />
          </Box>
        )}
        <Tag colorScheme={isExpired ? 'red' : 'yellow'} size='sm' justifyContent='center'>
          {(() => {
            switch (true) {
              case isExpired:
                return 'Expired'
              case isStatusLoading:
              case !estimatedExpiryTime:
                return 'Fetching expiry time...'
              default: {
                const timeToExpiry = dayjs
                  .duration(dayjs(estimatedExpiryTime).diff(dayjs()))
                  .humanize()
                return `Expires in: ${timeToExpiry}`
              }
            }
          })()}
        </Tag>
      </Flex>
      <Stack spacing={4} flex={1} minWidth={0}>
        <Stack>
          <Text color='text.subtle'>Send</Text>
          <Flex alignItems='center' gap={2}>
            <AssetIcon assetId={sellAssetId} size='sm' />
            <VStack spacing={0} alignItems='flex-start'>
              <Flex alignItems='center' gap={1}>
                <Amount.Crypto value={sellAmountCryptoPrecision} symbol={sellAsset.symbol} />
                <CopyButton text={sellAmountCryptoPrecision} />
              </Flex>
              {sellAsset.relatedAssetKey && (
                <Text fontSize='xs' color='text.subtle'>
                  on {sellAsset.networkName}
                </Text>
              )}
            </VStack>
          </Flex>
        </Stack>
        {!isExpired && (
          <Stack>
            <Text color='text.subtle'>To</Text>
            <AddressInput
              address={swapData.address || ''}
              // eslint-disable-next-line react-memo/require-usememo
              minTruncationLength={{ base: 16, md: 23 }}
              ariaLabel='Copy address'
            />
          </Stack>
        )}
        <Divider borderColor='border.base' />
        <Stack>
          <Text color='text.subtle'>You will receive</Text>
          <Flex gap={2} alignItems='center'>
            <AssetIcon assetId={buyAssetId} size='sm' />
            <VStack spacing={0} alignItems='flex-start'>
              <Amount.Crypto value={buyAmountCryptoPrecision || '0'} symbol={buyAsset.symbol} />
              {buyAsset.relatedAssetKey && (
                <Text fontSize='xs' color='text.subtle'>
                  on {buyAsset.networkName}
                </Text>
              )}
            </VStack>
          </Flex>
        </Stack>
      </Stack>
    </CardBody>
  )
}

const PendingSwapCardBody = ({
  swapStatus,
  sellAssetId,
  buyAssetId,
  sellAmountCryptoPrecision,
  buyAmountCryptoPrecision,
}: {
  swapStatus?: {
    status: ChainflipSwapStatus
  }
  sellAssetId: AssetId | undefined
  buyAssetId: AssetId | undefined
  sellAmountCryptoPrecision: string
  buyAmountCryptoPrecision: string
}) => {
  const navigate = useNavigate()
  const config = getChainflipStatusConfig(swapStatus?.status.state, swapStatus)
  const StatusIcon = config.icon
  const isCompleted = swapStatus?.status.state === 'completed'
  const isRefunded = Boolean(swapStatus?.status.refundEgress) && isCompleted
  const hasSentMixpanelSwapCompletedEvent = useRef(false)

  const sellAsset = useAssetById(sellAssetId)
  const buyAsset = useAssetById(buyAssetId)

  const sourceAsset = useMemo(
    () => (sellAsset ? getChainflipId(sellAsset.assetId) : ''),
    [sellAsset],
  )
  const destinationAsset = useMemo(
    () => (buyAsset ? getChainflipId(buyAsset.assetId) : ''),
    [buyAsset],
  )

  const { data: sellAssetMarketData } = useMarketDataByAssetIdQuery(sellAssetId || '')
  const { data: buyAssetMarketData } = useMarketDataByAssetIdQuery(buyAssetId || '')

  const sellAmountFiat = useMemo(() => {
    if (!sellAssetMarketData?.price || !sellAmountCryptoPrecision) return '0'
    return bnOrZero(sellAmountCryptoPrecision).times(sellAssetMarketData.price).toString()
  }, [sellAssetMarketData?.price, sellAmountCryptoPrecision])

  const buyAmountFiat = useMemo(() => {
    if (!buyAssetMarketData?.price || !buyAmountCryptoPrecision) return '0'
    return bnOrZero(buyAmountCryptoPrecision).times(buyAssetMarketData.price).toString()
  }, [buyAmountCryptoPrecision, buyAssetMarketData?.price])

  useEffect(() => {
    if (!(sellAssetId && buyAssetId)) return
    if (isCompleted && !hasSentMixpanelSwapCompletedEvent.current) {
      mixpanel?.track(MixPanelEvent.SwapCompleted, {
        sourceAsset,
        destinationAsset,
        sellAmountCryptoPrecision,
        sellAmountFiat,
        buyAmountCryptoPrecision,
        buyAmountFiat,
      })
      hasSentMixpanelSwapCompletedEvent.current = true
    }
  }, [
    buyAmountCryptoPrecision,
    buyAmountFiat,
    buyAssetId,
    destinationAsset,
    isCompleted,
    sellAmountCryptoPrecision,
    sellAmountFiat,
    sellAssetId,
    sourceAsset,
  ])

  const handleLaunchApp = useCallback(() => {
    mixpanel?.track(MixPanelEvent.LaunchShapeshiftApp)
    window.open('https://app.shapeshift.com', '_blank')
  }, [])

  const handleDoAnotherSwap = useCallback(() => {
    mixpanel?.track(MixPanelEvent.DoAnotherSwap)
    navigate('/')
  }, [navigate])

  return (
    <CardBody height='full' display='flex' alignItems='center' justifyContent='center'>
      <Flex direction='column' alignItems='center' py={8}>
        <Circle size='36px' bg={config.color} mb={3}>
          <StatusIcon size={18} color='black' />
        </Circle>
        <Flex gap={2} alignItems='center'>
          <SlideFade in={true} offsetY='20px' style={slideFadeSx}>
            <Text fontSize='lg' fontWeight='medium'>
              {config.message}
            </Text>
          </SlideFade>
          {swapStatus?.status.state !== 'waiting' && swapStatus?.status.swapId && (
            <Link
              href={`${CHAINFLIP_EXPLORER_BASE_URL}/swaps/${swapStatus?.status.swapId}`}
              isExternal
              color='blue.500'
              _hover={linkHoverSx}
            >
              <FaArrowUpRightFromSquare size={14} />
            </Link>
          )}
        </Flex>
        {isCompleted && !isRefunded && (
          <SlideFade in={true} offsetY='20px'>
            <VStack spacing={4} mt={2}>
              <Text fontSize='md' color='gray.500'>
                Do more with the ShapeShift platform
              </Text>
              <Flex gap={2}>
                <Button colorScheme='blue' size='md' onClick={handleLaunchApp}>
                  Launch Shapeshift App
                </Button>
                <Button colorScheme='gray' size='md' onClick={handleDoAnotherSwap}>
                  Do Another Swap
                </Button>
              </Flex>
            </VStack>
          </SlideFade>
        )}
      </Flex>
    </CardBody>
  )
}

const StatusMessageCard = ({
  status,
  title,
  description,
  onDone,
  children,
}: {
  status: 'warning' | 'error'
  title: string
  description: string
  onDone: () => void
  children?: React.ReactNode
}) => (
  <Card width='full' maxW='560px'>
    <CardBody display='flex' flexDir='column' gap={4}>
      <Alert status={status} borderRadius='lg' alignItems='flex-start'>
        <AlertIcon boxSize={5} />
        <Stack spacing={1}>
          <Text fontWeight='bold'>{title}</Text>
          <Text fontSize='sm'>{description}</Text>
        </Stack>
      </Alert>
      {children}
    </CardBody>
    <CardFooter px={6} bg='background.surface.raised.base' borderBottomRadius='xl'>
      <Button width='100%' variant='solid' onClick={onDone}>
        Start a new swap
      </Button>
    </CardFooter>
  </Card>
)

// Shown when this tab did not create the swap (e.g. the link was opened elsewhere). Only data
// returned by the broker for this swapId is shown, and never a deposit address.
const BrokerOnlyStatus = ({
  swapStatus,
  isLoading,
  isError,
  onRetry,
  onDone,
}: {
  swapStatus?: { status: ChainflipSwapStatus }
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  onDone: () => void
}) => {
  const state = swapStatus?.status.state
  const isRefunded = Boolean(swapStatus?.status.refundEgress) && state === 'completed'
  const destinationAddress = swapStatus?.status.destinationAddress

  return (
    <StatusMessageCard
      status='warning'
      title='Deposit details unavailable'
      description='Deposit details are only shown in the browser tab where this swap was created. Never send funds to an address received in a link or message.'
      onDone={onDone}
    >
      {!swapStatus && isLoading && (
        <VStack spacing={4} py={2}>
          <Spinner size='lg' />
          <Text color='text.subtle'>Fetching swap status from Chainflip…</Text>
        </VStack>
      )}
      {!swapStatus && isError && (
        <Stack spacing={2}>
          <Text color='text.subtle'>Chainflip status is unavailable right now.</Text>
          <Button variant='outline' onClick={onRetry}>
            Retry
          </Button>
        </Stack>
      )}
      {swapStatus && (
        <>
          <Text>
            Status: <b>{getChainflipStatusConfig(state, swapStatus).message}</b>
          </Text>
          <StatusStepper state={state} isRefunded={isRefunded} isFailed={state === 'failed'} />
          {destinationAddress && (
            <Stack spacing={2}>
              <Text color='text.subtle'>Receive Address (reported by Chainflip)</Text>
              <AddressInput
                address={destinationAddress}
                // eslint-disable-next-line react-memo/require-usememo
                minTruncationLength={{ base: 16, md: 44 }}
                ariaLabel='Copy receive address'
              />
            </Stack>
          )}
        </>
      )}
    </StatusMessageCard>
  )
}

export const Status = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const swapId = searchParams.get('swapId')
  const isValidSwapId = Boolean(swapId && /^\d+$/.test(swapId))

  // The only source of deposit details: what this tab stored when it created the swap.
  // Any deposit address, channel, asset, amount or address in the URL is ignored.
  const swapSession = useMemo(() => getSwapSession(swapId), [swapId])

  const {
    data: swapStatus,
    isLoading: isStatusLoading,
    isError: isStatusError,
    isFetching: isStatusFetching,
    refetch: refetchStatus,
  } = useChainflipStatusQuery({
    swapId: Number(swapId),
    enabled: isValidSwapId,
  })

  // Deposit details are only shown once a broker response for this swapId has been checked
  // against the session. "No response yet" or "request failed" is not the same as "verified".
  const sessionMismatches = useMemo(() => {
    if (!(swapSession && swapStatus?.status)) return
    const mismatches: string[] = getSwapSessionMismatches(swapSession, swapStatus.status)
    if (swapStatus.id !== undefined && Number(swapStatus.id) !== swapSession.swapId) {
      mismatches.push('swapId')
    }
    return mismatches
  }, [swapSession, swapStatus])

  const isCompleted = swapStatus?.status.state === 'completed'
  const shouldDisplayPendingSwapBody = useMemo(
    () => swapStatus?.status && swapStatus?.status.state !== 'waiting',
    [swapStatus?.status],
  )

  const sellAssetId = swapSession?.sellAssetId
  const buyAssetId = swapSession?.buyAssetId
  const sellAmountCryptoBaseUnit = swapSession?.sellAmountCryptoBaseUnit ?? ''

  const sellAsset = useAssetById(sellAssetId)
  const buyAsset = useAssetById(buyAssetId)

  const quoteParams = useMemo(
    () => ({
      sourceAsset: sellAsset ? getChainflipId(sellAsset.assetId) : undefined,
      destinationAsset: buyAsset ? getChainflipId(buyAsset.assetId) : undefined,
      amount: sellAmountCryptoBaseUnit,
    }),
    [sellAsset, buyAsset, sellAmountCryptoBaseUnit],
  )

  const { data: quote } = useChainflipQuoteQuery(quoteParams)

  const swapData = useMemo(
    () => ({
      channelId: swapSession?.channelId,
      address: swapSession?.depositAddress ?? '',
    }),
    [swapSession],
  )

  const sellAmountCryptoPrecision = useMemo(() => {
    if (!sellAsset?.precision || !sellAmountCryptoBaseUnit) return '0'
    return fromBaseUnit(sellAmountCryptoBaseUnit, sellAsset.precision)
  }, [sellAsset?.precision, sellAmountCryptoBaseUnit])

  const buyAmountCryptoPrecision = useMemo(() => {
    if (!quote?.egressAmountNative || !buyAsset?.precision) return '0'
    return fromBaseUnit(quote.egressAmountNative, buyAsset.precision)
  }, [quote?.egressAmountNative, buyAsset?.precision])

  const handleCancel = useCallback(() => navigate('/'), [navigate])
  const handleRetryStatus = useCallback(() => refetchStatus(), [refetchStatus])

  if (!isValidSwapId) {
    return (
      <StatusMessageCard
        status='error'
        title='Swap not found'
        description='This status link is missing a valid swap ID.'
        onDone={handleCancel}
      />
    )
  }

  if (!swapSession) {
    return (
      <BrokerOnlyStatus
        swapStatus={swapStatus}
        isLoading={isStatusLoading}
        isError={isStatusError && !isStatusFetching}
        onRetry={handleRetryStatus}
        onDone={handleCancel}
      />
    )
  }

  if (!sessionMismatches) {
    if (isStatusError && !isStatusFetching) {
      return (
        <StatusMessageCard
          status='error'
          title='Swap details could not be verified yet'
          description='Chainflip status is unavailable right now. Deposit details will be shown once Chainflip confirms this swap. Do not send any funds until then.'
          onDone={handleCancel}
        >
          <Button variant='outline' onClick={handleRetryStatus}>
            Retry
          </Button>
        </StatusMessageCard>
      )
    }

    return (
      <Card width='full' maxW='560px'>
        <CardBody>
          <VStack spacing={4} py={6}>
            <Spinner size='lg' />
            <Text color='text.subtle'>Verifying swap details with Chainflip…</Text>
          </VStack>
        </CardBody>
      </Card>
    )
  }

  if (sessionMismatches.length > 0) {
    return (
      <StatusMessageCard
        status='error'
        title='Swap details could not be verified'
        description='The details for this swap do not match what Chainflip reports. Do not send any funds for this swap.'
        onDone={handleCancel}
      />
    )
  }

  if (!(sellAssetId && buyAssetId)) return null
  if (!(sellAsset && buyAsset)) return null

  return (
    <Card width='full' maxW='560px'>
      <CardHeader {...cardHeaderSx}>
        <Text color='text.subtle'>Channel ID:</Text>
        {swapData.channelId && (
          <Flex gap={2} alignItems='center'>
            <Text>{swapData.channelId.toString()}</Text>
            {swapData.channelId && swapStatus?.status.depositChannel?.id && (
              <Link
                href={`${CHAINFLIP_EXPLORER_BASE_URL}/channels/${swapStatus?.status.depositChannel?.id}`}
                isExternal
                color='blue.500'
                _hover={linkHoverSx}
              >
                <FaArrowUpRightFromSquare size={12} />
              </Link>
            )}
          </Flex>
        )}
      </CardHeader>
      <Box position='relative' minH={isCompleted ? '250px' : '150px'}>
        <SlideFade in={!shouldDisplayPendingSwapBody} unmountOnExit>
          <IdleSwapCardBody
            swapData={swapData}
            sellAssetId={sellAssetId}
            buyAssetId={buyAssetId}
            sellAmountCryptoPrecision={sellAmountCryptoPrecision}
            buyAmountCryptoPrecision={buyAmountCryptoPrecision}
            estimatedExpiryTime={swapStatus?.status.depositChannel?.estimatedExpiryTime}
            isStatusLoading={isStatusLoading}
            isExpired={swapStatus?.status.depositChannel?.isExpired}
          />
        </SlideFade>
        {!swapStatus?.status.depositChannel?.isExpired && !shouldDisplayPendingSwapBody && (
          <Center px={6}>
            <Alert status='info' mb={6} borderRadius='lg'>
              <AlertIcon boxSize={5} />
              <Text fontSize='sm'>
                Send {sellAmountCryptoPrecision} {sellAsset.symbol} from any wallet to the address
                or scan the QR code above.
              </Text>
            </Alert>
          </Center>
        )}
        <SlideFade in={shouldDisplayPendingSwapBody} unmountOnExit style={pendingSlideFadeSx}>
          <PendingSwapCardBody
            swapStatus={swapStatus}
            sellAssetId={sellAssetId}
            buyAssetId={buyAssetId}
            sellAmountCryptoPrecision={sellAmountCryptoPrecision}
            buyAmountCryptoPrecision={buyAmountCryptoPrecision}
          />
        </SlideFade>
      </Box>
      <StatusStepper
        state={swapStatus?.status.state}
        isRefunded={
          Boolean(swapStatus?.status.refundEgress) && swapStatus?.status.state === 'completed'
        }
        isFailed={swapStatus?.status.state === 'failed'}
      />
      <CardFooter
        flexDir='column'
        gap={4}
        px={6}
        bg='background.surface.raised.base'
        borderBottomRadius='xl'
      >
        <Text fontWeight='bold'>Order Details</Text>
        <Stack spacing={4}>
          <Flex width='full' justifyContent='space-between'>
            <Flex alignItems='center' gap={2}>
              <AssetIcon assetId={sellAssetId} size='sm' />
              <Text color='text.subtle'>Refund Address</Text>
            </Flex>
          </Flex>
          <AddressInput
            address={swapSession.refundAddress}
            // eslint-disable-next-line react-memo/require-usememo
            minTruncationLength={{ base: 16, md: 44 }}
            ariaLabel='Copy refund address'
          />
        </Stack>
        <Stack spacing={4}>
          <Flex width='full' justifyContent='space-between'>
            <Flex alignItems='center' gap={2}>
              <AssetIcon assetId={buyAssetId} size='sm' />
              <Text color='text.subtle'>Receive Address</Text>
            </Flex>
          </Flex>
          <AddressInput
            address={swapSession.destinationAddress}
            // eslint-disable-next-line react-memo/require-usememo
            minTruncationLength={{ base: 16, md: 44 }}
            ariaLabel='Copy receive address'
          />
        </Stack>
        <Divider borderColor='border.base' />
        <Stack spacing={2}>
          <Flex alignItems='center' justifyContent='space-between'>
            <Text color='text.subtle'>Estimated Receive</Text>
            <Amount.Crypto value={buyAmountCryptoPrecision || '0'} symbol={buyAsset.symbol} />
          </Flex>
          <Flex alignItems='center' justifyContent='space-between'>
            <Text color='text.subtle'>Estimated Time</Text>
            <Text>
              {quote?.estimatedDurationSeconds
                ? dayjs.duration(quote.estimatedDurationSeconds, 'seconds').humanize()
                : 'N/A'}
            </Text>
          </Flex>
          <Flex alignItems='center' justifyContent='space-between'>
            <Text color='text.subtle'>Estimated Rate</Text>
            <Flex gap={1}>
              <Amount.Crypto value='1' symbol={sellAsset.symbol} suffix='=' />
              <Amount.Crypto
                value={quote?.estimatedPrice.toString() || '0'}
                symbol={buyAsset.symbol}
              />
            </Flex>
          </Flex>
        </Stack>
        <Button width='100%' variant='solid' onClick={handleCancel} mt={2}>
          Cancel
        </Button>
      </CardFooter>
    </Card>
  )
}
