import { useState, useRef, useEffect } from 'react'
import './App.css'
import gloveBg from './assets/white-glove.svg'

let _testNextId = 1

class Card {
  constructor(id, number, colorCode, type, subtype, owner) {
    this.id = id
    this.number = number
    this.colorCode = colorCode
    this.type = type
    this.subtype = subtype
    this.owner = owner
    this.locked = false
  }
}

class Deck {
  constructor() {
    this.pileActionMoney = []
    this.pileHouse = []
    this._nextId = 1
  }

  add(type, subtype, colorCode) {
    const card = new Card(
      `card-${this._nextId++}`,
      null,
      colorCode,
      type,
      subtype,
      'Player'
    )
    if (type === 'House') {
      this.pileHouse.push(card)
    } else {
      this.pileActionMoney.push(card)
    }
  }

  build() {
    const houseColors = [
      '#1e90ff', '#48dbfb', '#0abde3', '#00d2d3', '#54a0ff',
      '#5f27cd', '#341f97', '#8854d0', '#a29bfe', '#6c5ce7'
    ]

    for (let i = 1; i <= 10; i++) {
      const color = houseColors[(i - 1) % houseColors.length]
      for (let n = 0; n <= 3; n++) {
        this.add('House', i, color)
      }
    }

    // Money cards → action/money pile
    for (let i = 1; i <= 5; i++) {
      for (let n = 0; n <= 10; n++) {
        this.add('Money', i, '#e67e22')
      }
    }

    const actionSubtypes = ['Block', 'Draw2', 'Steal', 'Joker']
    for (const subtype of actionSubtypes) {
      for (let n = 0; n <= 5; n++) {
        this.add('Action', subtype, '#ff6b6b')
      }
    }

    return this
  }

  shuffle() {
    // Shuffle action/money pile
    for (let i = this.pileActionMoney.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[this.pileActionMoney[i], this.pileActionMoney[j]] = [this.pileActionMoney[j], this.pileActionMoney[i]]
    }
    // Shuffle house pile
    for (let i = this.pileHouse.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[this.pileHouse[i], this.pileHouse[j]] = [this.pileHouse[j], this.pileHouse[i]]
    }
    return this
  }

  deal(count) {
    if (count >= this.pileActionMoney.length) {
      const cards = [...this.pileActionMoney]
      this.pileActionMoney = []
      return cards
    }
    return this.pileActionMoney.splice(this.pileActionMoney.length - count, count)
  }

  get remaining() {
    return this.pileActionMoney.length
  }
}

function computeGroups(cards) {
  const groups = new Map()

  for (const card of cards) {
    if (!groups.has(card.subtype)) {
      groups.set(card.subtype, { cards: [], locked: false })
    }
    groups.get(card.subtype).cards.push({ ...card })
  }

  const result = []
  for (const [, group] of groups) {
    const isLocked = group.cards.length >= 3
    group.cards.forEach(c => { c.locked = isLocked })
    group.locked = isLocked
    result.push(group)
  }

  result.sort((a, b) => a.cards[0].subtype - b.cards[0].subtype)

  return result
}

function Zone({ label, cards, zoneIndex, draggedId, highlightZone, onCardDragStart, onCardDragOver, onCardDrop, onZoneDrop, housesGroups, isPlayarea, isComputerHand, isComputerHouses, playAreaCards, restartAvailable, ...rest }) {
  const { gameState, onToggleReveal: onToggleRevealWrapper } = rest;
  const [isOver, setIsOver] = useState(false)
  const containerRef = useRef(null)

  function handleZoneDragOver(e) {
    e.preventDefault()
    setIsOver(true)
  }

  function handleZoneDragLeave(e) {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsOver(false)
    }
  }

  function getCardIdUnderCursor(clientX, clientY) {
    try {
      const element = document.elementFromPoint(clientX, clientY)
      if (!element) return null
      let current = element
      while (current && current !== containerRef.current && current.parentElement) {
        if (current.dataset.cardId) return current.dataset.cardId
        current = current.parentElement
      }
    } catch {
      // silently ignore
    }
    return null
  }

  function handleZoneDrop(e) {
    e.preventDefault()
    setIsOver(false)
    e.stopPropagation()

    const clientX = typeof e.clientX !== 'undefined' ? e.clientX : e.pageX
    const clientY = typeof e.clientY !== 'undefined' ? e.clientY : e.pageY
    const targetCardId = getCardIdUnderCursor(clientX, clientY)

    if (targetCardId) {
      onCardDrop(e, zoneIndex, targetCardId)
    } else {
      onZoneDrop(e, zoneIndex)
    }
  }

  // Render grouped cards for Player houses or Computer houses zones
  if (housesGroups && (label === 'Player houses' || label === 'Computer houses')) {
    const realGroupsCount = housesGroups.filter(g => g.cards.length >= 1).length
    return (
      <div className={`zone ${isOver ? 'over' : ''} ${isComputerHouses ? 'zone-computer' : ''} ${label === highlightZone ? 'highlight-target' : ''}`}
        ref={containerRef}
        onDragOver={handleZoneDragOver}
        onDragLeave={handleZoneDragLeave}
        onDrop={handleZoneDrop}
      >
        <h3 className="zone-label">{label}</h3>
        <div className="zone-cards-houses">
          {housesGroups.map((group, gi) => (
            group.cards.length >= 1 && (
              <div key={gi} className={`house-group-container ${group.locked ? 'house-group-locked' : ''}`} style={{ padding: group.locked ? 4 : undefined }}>
                {group.cards.map((card) => (
                  <CardItem
                    key={card.id}
                    card={card}
                    isDragging={draggedId === card.id}
                    onDragStart={onCardDragStart}
                    onDragOver={onCardDragOver}
                    onDrop={onCardDrop}
                    zoneIndex={zoneIndex}
                    isLocked={group.locked}
                  />
                ))}
              </div>
            )
          ))}
          {Array.from({ length: 3 - realGroupsCount }).map((_, i) => (
            <div key={`house-placeholder-${i}`} className="card-placeholder" style={{ opacity: realGroupsCount < 1 ? 0.6 : undefined }} />
          ))}
        </div>
      </div>
    )
  }

  // Render Computer hand with hidden/revealed cards
  if (isComputerHand) {
    const { revealedComputerCards, globalRevealComputerCards } = rest;
    const placeholderCount = Math.max(0, 5 - cards.length);
    return (
      <div className={`zone ${isOver ? 'over' : ''} zone-computer`}
        ref={containerRef}
        onDragOver={handleZoneDragOver}
        onDragLeave={handleZoneDragLeave}
        onDrop={handleZoneDrop}
      >
        <h3 className="zone-label">{label}</h3>
        <div className="zone-cards">
          {cards.map((card) => {
            if (!card) return null;
            const isRevealed = globalRevealComputerCards || revealedComputerCards?.has(card.id);
            return isRevealed ? (
              <CardItem
                key={card.id}
                card={card}
                isDragging={false}
                onDragStart={() => {}}
                onDragOver={() => {}}
                onDrop={() => {}}
                zoneIndex={zoneIndex}
              />
            ) : (
              <div
                key={card.id}
                className={`card card-computer-back`}
                style={{ borderColor: '#1a1a2e', backgroundColor: '#000' }}
                data-card-id={card.id}
                onClick={() => {
                  if (onToggleRevealWrapper) onToggleRevealWrapper(card.id)
                }}
              >
                <svg viewBox="0 0 140 160" className="card-back-svg">
                  <rect x="10" y="10" width="120" height="140" rx="8" fill="#1a1a2e" stroke="#333" strokeWidth="2"/>
                  <rect x="20" y="20" width="100" height="120" rx="6" fill="none" stroke="#444" strokeWidth="1"/>
                  <text x="70" y="85" textAnchor="middle" fill="#555" fontSize="36" fontWeight="bold">?</text>
                </svg>
              </div>
            )
          })}
          {Array.from({ length: placeholderCount }).map((_, i) => (
            <div key={`comp-placeholder-${i}`} className="card-placeholder" style={{ opacity: 0.4 }} />
          ))}
        </div>
      </div>
    )
  }

  // Render Buttonzone with dynamic action button
  if (rest.buttonzone) {
    const { gameState, onGameAction } = rest;
    const moneyCards = playAreaCards?.filter((c) => c?.type === 'Money') || []
    const sum = moneyCards.reduce((s, c) => s + (c?.subtype || 0), 0)

    const stateLabels = {
      'Draw': 'Draw',
      'Bidding': 'Bid',
      'UserPlay': 'Ready',
      'ComputerPlay': 'Wait',
      'CounterComputer': 'Pass',
      'Victory': 'Restart',
      'Defeat': 'Restart',
    }

    return (
      <div className={`zone ${isOver ? 'over' : ''} zone-buttonzone`}
        ref={containerRef}
        onDragOver={handleZoneDragOver}
        onDragLeave={handleZoneDragLeave}
        onDrop={onZoneDrop}
      >
        <h3 className="zone-label">{label}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          {(gameState !== 'Victory' && gameState !== 'Defeat') ? (
            <button
              className="draw-btn-playarea"
              onClick={onGameAction}
              title={gameState}
              disabled={gameState === 'ComputerPlay'}
              style={{
                ...(gameState === 'ComputerPlay'
                  ? { background: '#95a5a6', color: '#7f8c8d', cursor: 'not-allowed', opacity: 0.6 }
                  : {}),
              }}
            >
              {stateLabels[gameState]}
            </button>
          ) : restartAvailable ? (
            <button className="draw-btn-playarea" onClick={onGameAction} style={{ background: '#2ed573' }} title="Restart">
              Restart
            </button>
          ) : (
            <div> </div>
          )}
          {gameState === 'Bidding' && (
            <div className="playarea-sum">
              Sum {sum}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Bidzone: no cards, never draggable
  if (rest.bidzone) {
    return (
      <div className={`zone ${isOver ? 'over' : ''} zone-bidzone`}
        ref={containerRef}
        onDragOver={handleZoneDragOver}
        onDragLeave={handleZoneDragLeave}
        onDrop={(e) => e.preventDefault()}
      >
        <h3 className="zone-label">{label}</h3>
        <div className="bidzone-empty" />
      </div>
    )
  }

  return (
    <div className={`zone ${isOver ? 'over' : ''} ${rest.bidzone ? 'zone-bidzone' : ''} ${rest.buttonzone ? 'zone-buttonzone' : ''} ${isPlayarea && gameState === 'Bidding' ? 'playarea-bidding' : ''} ${label === highlightZone ? 'highlight-target' : ''}`}
      ref={containerRef}
      onDragOver={handleZoneDragOver}
      onDragLeave={handleZoneDragLeave}
      onDrop={handleZoneDrop}
    >
      <h3 className="zone-label">{label}</h3>
      {isPlayarea ? (
        <div className="playarea-layout" style={{ minHeight: 206 }}>
          <div className="playarea-cards"
            style={{ position: 'relative', minHeight: 206 }}
          >
            {gameState === 'Draw' && (
              <div className="draw-prompt-inline">Start your turn by drawing a new card {'\u2192'}</div>
            )}
            {gameState === 'Victory' && (
              <div className="draw-prompt-inline victory-text">Victory!</div>
            )}
            {gameState === 'Defeat' && (
              <div className="draw-prompt-inline defeat-text">Defeat!</div>
            )}
            {cards.map((card) => (
              <CardItem
                key={card.id}
                card={card}
                isDragging={draggedId === card.id}
                onDragStart={onCardDragStart}
                onDragOver={onCardDragOver}
                onDrop={onCardDrop}
                zoneIndex={zoneIndex}
              />
            ))}
            {Array.from({ length: 4 - cards.length }).map((_, i) => (
              <div key={`playarea-placeholder-${i}`} className="card-placeholder" style={{ opacity: cards.length < 1 ? 0.5 : undefined }} />
            ))}
          </div>
          <div className="playarea-sidebar" />
        </div>
      ) : (
        <div className="zone-cards">
            {cards.map((card) => {
              const isPlayerCardDisabled =
                gameState === 'Draw' || gameState == 'ComputerPlay' || gameState == 'Victory' || gameState == 'Defeat' ||
                (gameState === 'Bidding' && card.type === 'Action' && card.subtype !== 'Draw2') ||
                (gameState === 'UserPlay' && ((card.type === 'Action' && card.subtype === 'Block') || card.type === 'Money')) ||
                (gameState === 'CounterComputer' && (card.type === 'Money' || (card.type === 'Action' && card.subtype !== 'Block')))

              return (
                <CardItem
                  key={card.id}
                  card={card}
                  isDragging={draggedId === card.id}
                  onDragStart={onCardDragStart}
                  onDragOver={onCardDragOver}
                  onDrop={onCardDrop}
                  zoneIndex={zoneIndex}
                  isAnimating={label === 'Player hand' && gameState === 'CounterComputer' && card.type === 'Action' && card.subtype === 'Block'}
                  grayedOut={isPlayerCardDisabled}
                  isLocked={isPlayerCardDisabled}
                />
              )
            })
          }
          {label === 'Player hand' && Array.from({ length: 5 - cards.length }).map((_, i) => (
            <div key={`player-placeholder-${i}`} className="card-placeholder" style={{ opacity: 0.4 }} />
          ))}
          {cards.length === 0 && Array.from({ length: 2 }).map((_, i) => (
            <div key={`zone-placeholder-${i}`} className="card-placeholder" style={{ opacity: 0.5 }} />
          ))}
        </div>
      )}
    </div>
  )
}

function CardItem({ card, isDragging, onDragStart, onDragOver, onDrop, isLocked, isAnimating, zoneIndex, grayedOut }) {
  const isAction = card.type === 'Action'
  const isHouse = card.type === 'House'
  const isMoney = card.type === 'Money'

  return (
    <div
      className={`card ${isDragging ? 'dragging' : ''} ${isLocked ? 'locked' : ''} ${isAction ? 'card-action' : ''} ${isHouse ? 'card-house' : ''} ${isMoney ? 'card-money' : ''} ${isAnimating && isAction ? 'card-animated' : ''}`}
      draggable={!isLocked}
      style={{
        borderColor: isMoney ? '#e67e22' : card.colorCode,
        backgroundColor: isMoney ? '#f5c49a' : grayedOut ? '#b0b0b0' : undefined,
        opacity: grayedOut ? 0.45 : 1,
        backgroundImage: isAction ? `url(${gloveBg})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        position: 'relative',
      }}
      data-card-id={card.id}
      onDragStart={(e) => !isLocked && onDragStart(e, card.id)}
      onDragOver={onDragOver}
      onDrop={(e) => { e.stopPropagation(); onDrop(e, zoneIndex, card.id); }}
    >
      {isAnimating && isAction && (
        <svg className="card-dash-overlay" viewBox="0 0 148 172">
          <rect x="1" y="1" width="146" height="170" rx="7" />
        </svg>
      )}
      {isHouse && (
        <svg className="house-icon" viewBox="0 0 140 160"
          fill={card.colorCode}
          stroke="#000"
          strokeWidth="2.5"
          strokeLinejoin="round"
        >
          <g transform="translate(70, 82) rotate(-5) scale(1.8)">
            <rect x="-30" y="0" width="60" height="45" rx="4" fill={card.colorCode} stroke="#000" strokeWidth="2.5" strokeLinejoin="round"/>
            <polygon points="-35,0 0,-40 35,0" fill={card.colorCode} stroke="#000" strokeWidth="2.5" strokeLinejoin="round"/>
          </g>
        </svg>
      )}
      <div className="card-content">
        {card.type === 'Action' ? (
          <span className="card-value card-value-action" style={{ color: card.colorCode }}>
            {card.subtype}
          </span>
        ) : (
          <>
            {card.type === 'Money' ? (
              <span className="money-circle">
                <span className="card-value" style={{ color: '#ffffff' }}>{card.subtype}</span>
              </span>
            ) : (
              <span className="card-value" style={{ color: card.colorCode }}>{card.subtype}</span>
            )}
          </>
        )}
      </div>
    </div>
  )
}

const GAME_DECK = new Deck().build().shuffle()
const INITIAL_HAND_COMPUTER = GAME_DECK.deal(5)
const INITIAL_HAND_PLAYER = GAME_DECK.deal(5)

function App() {
  const [zones, setZones] = useState({
    'Computer hand': INITIAL_HAND_COMPUTER,
    'Computer houses': [],
    Playarea: [],
    Bidzone: [],
    Buttonzone: [],
    'Player hand': INITIAL_HAND_PLAYER,
    'Player houses': [],
  })

  const [draggedId, setDraggedId] = useState(null)
  const [highlightZone, setHighlightZone] = useState(null)
  const [targetedCard, setTargetedCard] = useState(null)
  const [cardAnimation, setCardAnimation] = useState(null)
  const [revealedComputerCards, setRevealedComputerCards] = useState(new Set())
  const [globalRevealComputerCards, setGlobalRevealComputerCards] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [gameLog, setGameLog] = useState([])
  const [restartAvailable, setRestartAvailable] = useState(false)
  const lastLoggedRef = useRef('')
  const gameLogRef = useRef(null)

  // Countdown timer for CounterComputer state
  const [countdown, setCountdown] = useState(0)
  const timerRef = useRef(null)
  const gameOverTimerRef = useRef(null)
  const playareaCardTargetRef = useRef(null)

  const gameStates = ['Draw', 'Bidding', 'UserPlay', 'ComputerPlay', 'CounterComputer', 'Victory', 'Defeat']
  const zoneNames = ['Computer hand', 'Computer houses', 'Playarea', 'Bidzone', 'Buttonzone', 'Player hand', 'Player houses']
  const [gameState, setGameState] = useState('Draw')

  // Shared end-state helper
  function goToEndState(gameEndedState) {
    clearTimeout(gameOverTimerRef.current)
    setRestartAvailable(false)
    setTimeout(() => {
      setGameState(gameEndedState)
      addGameLog(`${gameEndedState === 'Victory' ? 'Player' : 'Computer'}: ${gameEndedState}!`)
      gameOverTimerRef.current = setTimeout(() => {
        setRestartAvailable(true)
        addGameLog('Restart available — click Restart to begin a new game')
      }, 5000)
    }, 1)
    return true
  }

  function addGameLog(description) {
    if (lastLoggedRef.current === description) return
    lastLoggedRef.current = description
    setGameLog(prev => [...prev, description])
  }

  function testAddActionToComputerHand() {
    const subtypes = ['Block', 'Draw2', 'Steal', 'Joker']
    const subtype = subtypes[Math.floor(Math.random() * subtypes.length)]
    const card = new Card(
      `test-action-${_testNextId++}`,
      null,
      '#6bff6b',
      'Action',
      subtype,
      'Player'
    )
    setZones(prev => ({ ...prev, 'Computer hand': [...prev['Computer hand'], card] }))
    addGameLog(`Test: Action (${subtype}) added to Computer hand`)
  }

  function testAddActionToPlayerHand() {
    const subtypes = ['Block', 'Draw2', 'Steal', 'Joker']
    const subtype = subtypes[Math.floor(Math.random() * subtypes.length)]
    const card = new Card(
      `test-action-${_testNextId++}`,
      null,
      '#6bff6b',
      'Action',
      subtype,
      'Player'
    )
    setZones(prev => ({ ...prev, 'Player hand': [...prev['Player hand'], card] }))
    addGameLog(`Test: Action (${subtype}) added to Player hand`)
  }

  function testAddHouseToComputerHouses() {
    if (GAME_DECK.pileHouse.length === 0) {
      addGameLog('Test: No house cards left in deck')
      return
    }
    const card = GAME_DECK.pileHouse.pop()
    setZones(prev => {
      const next = { ...prev, 'Computer houses': [...prev['Computer houses'], card] }
      checkVictoryOrDefeat(next)
      addGameLog(`Test: House ${card.subtype} added to Computer houses`)
      return next
    })
  }

  function testAddHouseToPlayerHouses() {
    if (GAME_DECK.pileHouse.length === 0) {
      addGameLog('Test: No house cards left in deck')
      return
    }
    const card = GAME_DECK.pileHouse.pop()
    setZones(prev => {
      const next = { ...prev, 'Player houses': [...prev['Player houses'], card] }
      checkVictoryOrDefeat(next)
      addGameLog(`Test: House ${card.subtype} added to Player houses`)
      return next
    })
  }

  function onGameAction() {
    const nextStateMap = {
      'Draw': 'Bidding',
      'Bidding': 'UserPlay',
      'UserPlay': 'ComputerPlay',
      'CounterComputer': () => {
        addGameLog('Player: CounterComputer')

        // Stop the timer
        clearInterval(timerRef.current)
        timerRef.current = null
        timerRunningRef.current = false
        setCountdown(0)
        addGameLog('Timer stopped by Pass')

        setTimeout(() => setGameState('ComputerPlay'), 1)
      },
      'Victory': null,
      'Defeat': null,
    }
    const next = nextStateMap[gameState]
    if (next) {
      addGameLog(`Player: ${gameState}`)

      // Start game logic on Draw button press
      if (gameState === 'Draw') {
        drawButtonPressed()
      }

      // Process bid on Bid button press
      if (gameState === 'Bidding') {
        bidButtonPressed()
      }

      // Deal card to computer hand on Ready button press
      if (gameState === 'UserPlay') {
        pressedReadyButton()
      }

      setTimeout(() => setGameState(next), 1)
    } else if (gameState === 'Victory' || gameState === 'Defeat') {
      reshuffle()
    }
  }

  function drawButtonPressed() {
    const handCard = GAME_DECK.remaining > 0 ? GAME_DECK.deal(1)[0] : null
    const bidCard = GAME_DECK.pileHouse.length > 0 ? GAME_DECK.pileHouse.pop() : null

    setZones(prev => {
      const next = { ...prev }
      if (handCard) {
        next['Player hand'] = [...prev['Player hand'], handCard]
      }
      if (bidCard) {
        next['Bidzone'] = [bidCard]
      }
      return next
    })

    addGameLog(handCard ? 'Game state: Bidding' : 'Deck depleted — Bidding starts')
  }

  function bidButtonPressed() {
    setZones((prev) => {
      const compHand = [...prev['Computer hand']]
      const moneyCardsFromComp = []
      const remainingComp = []
      let drawn = 0
      for (const card of compHand) {
        if (card.type === 'Money' && drawn < 2) {
          moneyCardsFromComp.push(card)
          drawn++
        } else {
          remainingComp.push(card)
        }
      }
      const compBid = moneyCardsFromComp.reduce((s, c) => s + c.subtype, 0)

      const playAreaMoney = []
      const remainingPlayarea = []
      for (const card of [...prev['Playarea']]) {
        if (card.type === 'Money') {
          playAreaMoney.push(card)
        } else {
          remainingPlayarea.push(card)
        }
      }
      const playerBid = playAreaMoney.reduce((s, c) => s + c.subtype, 0)

      addGameLog(`Computer bid: ${compBid} versus player bid: ${playerBid}`)

      const bidZoneCard = prev['Bidzone']?.[0] || null
      let result = {
        ...prev,
        'Computer hand': remainingComp,
        Playarea: remainingPlayarea,
        Bidzone: [],
      }

      if (bidZoneCard) {
        if (compBid >= playerBid) {
          addGameLog(`Computer wins house card bid`)
          result['Computer houses'] = [...prev['Computer houses'], bidZoneCard]
        } else {
          addGameLog(`Player wins house card bid`)
          result['Player houses'] = [...prev['Player houses'], bidZoneCard]
        }
      }

      checkVictoryOrDefeat(result)

      return result
    })

    addGameLog('Game state: UserPlay')
  }

  function pressedReadyButton() {
    if (GAME_DECK.pileActionMoney.length > 0) {
      setZones(prev => ({ ...prev, 'Computer hand': [...prev['Computer hand'], GAME_DECK.deal(1)[0]] }))
    }
  }

  function checkVictoryOrDefeat(nextZones) {
    let gameEndedState = null;

    // Check both zones for victory/defeat
    const playerGroups = computeGroups(nextZones['Player houses'] || [])
    const playerLocked = playerGroups.filter(g => g.locked).length
    if (playerLocked >= 2) {
      addGameLog('Player: Cards locked — Victory!')
      gameEndedState = 'Victory';
    }

    const compGroups = computeGroups(nextZones['Computer houses'] || [])
    const compLocked = compGroups.filter(g => g.locked).length
    if (compLocked >= 2) {
      addGameLog('Computer: Computer has two locked sets — Defeat!')
      gameEndedState ='Defeat';
    }

    if (gameEndedState) {
      goToEndState(gameEndedState)
      return true
    }

    return false
  }

  function checkComputerUsingBlock(movedCard, targetZone, compHand, showCardAnimation, addGameLog) {
    if (movedCard.type !== 'Action' || movedCard.subtype === 'Block') return false;
    const blockIdx = compHand.findIndex(c => c.type === 'Action' && c.subtype === 'Block');

    if (blockIdx > -1) {
      addGameLog(`Player: ${movedCard.subtype} action was cancelled by Computer's Block`);

      // Capture blockCard before async timeout loses reference
      const blockCard = compHand[blockIdx];
      setTimeout(() => {
        if (blockCard) {
          showCardAnimation(blockCard);
          setTimeout(() => showCardAnimation(null), 900);
        }
      }, 1);

      return true;
    }
    return false
  }

  // Shared: Block action during CounterComputer — clears playarea, stops timer, goes to ComputerPlay
  function handleBlockDuringCounterComputer() {
    setZones((prev) => {
      const next = { ...prev }
      next['Playarea'] = []
      clearInterval(timerRef.current)
      timerRef.current = null
      timerRunningRef.current = false
      setCountdown(0)
      addGameLog('Player: Played Block — clearing playarea')
      return next
    })
    setTimeout(() => setGameState('ComputerPlay'), 1)
  }

  function onCardDragStart(e, id) {
    setDraggedId(id)
    let draggedCard = null
    for (const name of zoneNames) {
      const found = zones[name]?.find(c => c.id === id)
      if (found) { draggedCard = found; break }
    }
    if (!draggedCard) {
      setHighlightZone(null)
      return
    }
    if (draggedCard.subtype === 'Joker') setHighlightZone('Player houses')
    else if (draggedCard.subtype === 'Steal') setHighlightZone('Computer houses')
    else setHighlightZone(null)
    e.dataTransfer.effectAllowed = 'move'
  }

   function onCardDragOver(e) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  function onCardDrop(e, targetZoneIndex, targetId) {
    if (!draggedId) return

    if (typeof targetZoneIndex !== 'number' || targetZoneIndex < 0 || targetZoneIndex >= zoneNames.length) {
      setDraggedId(null)
      setHighlightZone(null)
      return
    }

    const targetZone = zoneNames[targetZoneIndex]

    setZones((prev) => {
      if (!prev || typeof prev !== 'object') return prev

      const sourceZoneName = zoneNames.find(
        (name) => Array.isArray(prev[name]) && prev[name].some((c) => c.id === draggedId)
      )
      if (!sourceZoneName) return prev
      if (sourceZoneName === 'Bidzone') return prev
      if (targetZone === 'Bidzone') return prev

      const draggedCard = prev[sourceZoneName].find((c) => c.id === draggedId)
      if (!draggedCard) return prev

      if (draggedId === targetId && sourceZoneName === targetZone) return prev

      // Resolve target card regardless of drag type (needed for both Joker and Steal)
      let targetCard
      if (targetId) {
        targetCard = prev[targetZone].find((c) => c.id === targetId)
      }

      let moved = draggedCard
      if (targetZone === 'Player houses' && draggedCard.type === 'Action' && draggedCard.subtype === 'Joker') {
        targetCard = prev[targetZone].find((c) => c.id === targetId)
        if (targetCard && targetCard.type === 'House') {
          addGameLog(`Player: Joker transforms into House ${targetCard.subtype}`)
          moved = {
            ...draggedCard,
            type: 'House',
            subtype: targetCard.subtype,
            colorCode: targetCard.colorCode,
          }
        } else {
          return prev
        }
      }

      const isDraw2 = draggedCard.type === 'Action' && draggedCard.subtype === 'Draw2'
      const isSteal = draggedCard.type === 'Action' && draggedCard.subtype === 'Steal'
      const isJoker = draggedCard.type === 'Action' && draggedCard.subtype === 'Joker'

      // === Step 1: Zone restrictions (early returns) ===
      const isDrawPhase = gameState === 'Draw'
      if (isDrawPhase) {
        // During Draw, no Action cards can be played yet
        return prev
      }
      // Bidding phase: only House cards to houses zones; Playarea accepts Money via onZoneDrop
      if (gameState === 'Bidding') {
        if ((targetZone === 'Player houses' || targetZone === 'Computer houses') && draggedCard.type !== 'House') return prev
      }
      // CounterComputer: only Block into Playarea as counter
      if (gameState === 'CounterComputer') {
        if (draggedCard.subtype !== 'Block' || targetZone !== 'Playarea') return prev;
      } else {
        // UserPlay: only Action cards to Playarea, Joker/Block to Player houses, Steal/House to Computer houses
        if (gameState !== 'UserPlay') return prev;

        if (targetZone === 'Playarea' && !isDraw2) return prev;
        // Never allow Steal or Joker into Playarea
        if (targetZone === 'Playarea' && ['Steal', 'Joker'].includes(draggedCard.subtype)) return prev;
        if (targetZone === 'Player houses' && !(isJoker || draggedCard.subtype === 'Block')) return prev;
        // Block can only be played into Player houses during CounterComputer
        if (targetZone === 'Player houses' && draggedCard.subtype === 'Block' && gameState !== 'CounterComputer') return prev;
        if (targetZone === 'Computer houses' && !isSteal && draggedCard.type !== 'House') return prev;
      }

      // === Step 2: Special case — Steal removes from game (no Zone state updates) ===
      if (isSteal && targetZone === 'Computer houses' && targetCard?.type === 'House') {
        const stolen = prev['Computer houses'].find((c) => c.id === targetId)
        if (!stolen) return prev
        const compHouseCards = [...prev['Computer houses']]
        const sameSubtypeCount = compHouseCards.filter((c) => c.type === 'House' && c.subtype === stolen.subtype).length
        if (sameSubtypeCount >= 3) return prev

        // Check Computer Block before processing Steal
        const compHandForSteal = prev['Computer hand'] || []
        const blockIdx = compHandForSteal.findIndex(c => c.type === 'Action' && c.subtype === 'Block')
        if (blockIdx !== -1) {
          addGameLog(`Player: Steal action was cancelled by Computer's Block`)
          const blockCard = compHandForSteal[blockIdx]
          setTimeout(() => {
            setCardAnimation(blockCard)
            setTimeout(() => setCardAnimation(null), 900)
          }, 1)
          // Discard both Steal and Block
          return { ...prev, 'Computer hand': compHandForSteal.filter(c => c.id !== blockCard.id), [sourceZoneName]: prev[sourceZoneName].filter(c => c.id !== draggedId) }
        }

        setTargetedCard(stolen)
        setTimeout(() => setTargetedCard(null), 900)
        addGameLog(`Player: Steal ${stolen.subtype} House from Computer`)

        // All mutations in one setZones — no nested call
        return {
          ...prev,
          'Computer houses': prev['Computer houses'].filter(c => c.id !== stolen.id),
          [sourceZoneName]: prev[sourceZoneName].filter(c => c.id !== draggedId),
          'Player houses': [...(prev['Player houses'] || []), stolen],
        }
      }

      // === Step 3: Prepare Zone state ===
      const sourceCards = [...prev[sourceZoneName]]
      const moveIdx = sourceCards.findIndex((c) => c.id === draggedId)
      if (moveIdx === -1) return prev

      const [spliced] = sourceCards.splice(moveIdx, 1)
      const movedCard = moved || spliced
      const next = { ...prev }
      next[sourceZoneName] = sourceCards

      // === Step 4: Block counter (only in UserPlay for Action cards) ===
      if (gameState === 'UserPlay' && draggedCard.type === 'Action') {
        let blockTarget = null
        if (isDraw2) blockTarget = 'Playarea'
        else if (isJoker) blockTarget = 'Player houses'
        else if (isSteal) blockTarget = 'Computer houses'

        if (blockTarget === targetZone) {
          const compHand = prev['Computer hand'] || []
          const blockIdx = compHand.findIndex((c) => c.type === 'Action' && c.subtype === 'Block')

          if (blockIdx !== -1) {
            addGameLog(`Player: ${draggedCard.subtype} action was cancelled by Computer's Block — card discarded`)
            setCardAnimation(draggedCard)
            setTimeout(() => setCardAnimation(null), 900)

            // Remove Block from computer hand (use next, not nested setZones)
            const compHandCopy = [...compHand]
            compHandCopy.splice(blockIdx, 1)
            next['Computer hand'] = compHandCopy

            // Discard the blocked card (remove from source zone)
            next[sourceZoneName] = sourceCards
            if (next[targetZone]) next[targetZone] = next[targetZone].filter(c => c.id !== draggedId)
            return next
          }
        }
      }

      // === Step 5: Action-specific handling (no Block) ===
      // isDraw2 → Playarea only, no target card needed — remove from play entirely
      if (isDraw2 && targetZone === 'Playarea') {
        next[targetZone] = next[targetZone].filter(c => c.id !== draggedId)
        const extraCards = GAME_DECK.deal(2)
        if (next['Player hand'] && extraCards.length > 0) {
          next['Player hand'] = [...next['Player hand'], ...extraCards]
        }
        setCardAnimation(draggedCard)
        setTimeout(() => setCardAnimation(null), 900)
      } else if (draggedCard.subtype === 'Block' && gameState === 'CounterComputer') {
        // Block during CounterComputer: use shared handler
        handleBlockDuringCounterComputer()
      } else {
        // Place non-Draw2 cards into target zone
        next[targetZone] = [...(next[targetZone] || []), movedCard]
      }

      // Log action cards that were placed
      if (movedCard.type === 'Action' && !isDraw2) {
        const subtypeDesc = movedCard.subtype === 'Block' ? 'Block' : movedCard.subtype === 'Steal' ? 'Steal' : `Play ${movedCard.subtype}`
        addGameLog(`Player: Played ${subtypeDesc}`)
      }

      if (targetZone === 'Player houses') {
        next[targetZone] = [...next[targetZone]].sort((a, b) => a.subtype - b.subtype);
      }

      // Check for victory/defeat after house card is placed
      checkVictoryOrDefeat(next)

      return next
    })

    setDraggedId(null)
    setHighlightZone(null)
  }

  // --------------------------------------------------------------------------------------------
  function onZoneDrop(e, zoneIndex) {
    if (!draggedId) return

    // Game state validation
    if (gameState === 'Draw') {
      setDraggedId(null)
      return
    }

    setZones((prev) => {
      if (!prev || typeof prev !== 'object') return prev

      const sourceZoneName = zoneNames.find(
        (name) => Array.isArray(prev[name]) && prev[name].some((c) => c.id === draggedId)
      )
      if (!sourceZoneName || sourceZoneName === 'Bidzone' || sourceZoneName === zoneNames[zoneIndex]) return prev

      const targetZone = zoneNames[zoneIndex]
      if (targetZone === 'Bidzone') return prev
      const movedCard = prev[sourceZoneName].find((c) => c.id === draggedId)

      // Playarea restrictions
      if (targetZone === 'Playarea') {
        // Never allow Steal or Joker into Playarea
        if (movedCard.type === 'Action' && ['Steal', 'Joker'].includes(movedCard.subtype)) return prev
        if (gameState === 'Draw') {
          if (movedCard.type !== 'Action') return prev
        } else if (gameState === 'Bidding') {
          // Allow Money cards and Draw2 action into Playarea during Bidding
          if (movedCard.type !== 'Money' && !(movedCard.type === 'Action' && movedCard.subtype === 'Draw2')) return prev
        } else if (gameState === 'UserPlay') {
          if (movedCard.type !== 'Action') return prev
          // Block is only allowed in Playarea during CounterComputer, nowhere else
          if (movedCard.subtype === 'Block') return prev
        } else if (gameState === 'CounterComputer') {
          // Only allow Block cards to be dropped during CounterComputer
          if (movedCard.type !== 'Action' || movedCard.subtype !== 'Block') return prev
        } else {
          return prev
        }
      }
      // Player houses restrictions
      if (targetZone === 'Player houses') {
        if (gameState === 'Draw') {
          if (!(movedCard.type === 'Action' && movedCard.subtype === 'Joker')) return prev
        } else if (gameState === 'UserPlay') {
          // Block can no longer be played into Player houses during UserPlay
          if (movedCard.type !== 'House' && !(movedCard.type === 'Action' && movedCard.subtype === 'Joker')) return prev
        } else {
          // Normal restriction: only house cards
          if (movedCard.type !== 'House') return prev
        }
      }
      // Computer houses restrictions
      if (targetZone === 'Computer houses') {
        if (movedCard.type === 'Money') return prev
        if (gameState === 'Draw') {
          if (!(movedCard.type === 'Action' && movedCard.subtype === 'Steal')) return prev
        } else if (gameState === 'UserPlay') {
          // Only Action non-House types need onCardDrop target — reject them here
          if (movedCard.type === 'Action' && movedCard.type !== 'House') return prev
        } else {
          // Normal restriction: only house cards
          if (movedCard.type !== 'House') return prev
        }
      }

      const next = { ...prev }
      const sourceCards = [...next[sourceZoneName]]
      const targetCards = [...next[zoneNames[zoneIndex]]]
      const moveIdx = sourceCards.findIndex((c) => c.id === draggedId)
      if (moveIdx === -1) return prev

      const [moved] = sourceCards.splice(moveIdx, 1)
      next[sourceZoneName] = sourceCards

      // === Unified Block counter check (after next is created — no nested setZones) ===
      let blockFired = false;
      let blockRemovedId = null;

      if (targetZone === 'Playarea' && gameState === 'UserPlay' && movedCard.type === 'Action' && movedCard.subtype === 'Draw2') {
        if (checkComputerUsingBlock(movedCard, targetZone, [...prev['Computer hand']], setCardAnimation, addGameLog)) {
          const compHand = [...prev['Computer hand']];
          const blockIdx = compHand.findIndex(c => c.type === 'Action' && c.subtype === 'Block');
          if (blockIdx !== -1) {
            compHand.splice(blockIdx, 1);
            next['Computer hand'] = compHand;
            blockFired = true;
            blockRemovedId = movedCard.id;
          }
        }
      }

      // Joker → Player houses during UserPlay
      if (!blockFired && targetZone === 'Player houses' && gameState === 'UserPlay' && movedCard.subtype === 'Joker') {
        if (checkComputerUsingBlock(movedCard, targetZone, [...prev['Computer hand']], setCardAnimation, addGameLog)) {
          const compHand = [...prev['Computer hand']];
          const blockIdx = compHand.findIndex(c => c.type === 'Action' && c.subtype === 'Block');
          if (blockIdx !== -1) {
            compHand.splice(blockIdx, 1);
            next['Computer hand'] = compHand;
            blockFired = true;
            addGameLog(`Player: ${moved.subtype} action was cancelled by Computer's Block — card discarded`);
            // Discard the blocked card (do not put it back)
          }
        }
      }

      // Steal → Computer houses during UserPlay (covers all Action cards)
      if (!blockFired && targetZone === 'Computer houses' && gameState === 'UserPlay' && movedCard.type === 'Action' && movedCard.subtype !== 'Block') {
        if (checkComputerUsingBlock(movedCard, targetZone, [...prev['Computer hand']], setCardAnimation, addGameLog)) {
          const compHand = [...prev['Computer hand']];
          const blockIdx = compHand.findIndex(c => c.type === 'Action' && c.subtype === 'Block');
          if (blockIdx !== -1) {
            compHand.splice(blockIdx, 1);
            next['Computer hand'] = compHand;
            blockFired = true;
            addGameLog(`Player: ${moved.subtype} action was cancelled by Computer's Block — card discarded`);
            // Discard the blocked card (do not put it back)
          }
        }
      }

      if (blockFired) {
        if (next[targetZone]) {
          next[targetZone] = next[targetZone].filter(c => c.id !== blockRemovedId);
        }
        return next;
      }

      // Draw2 action: remove from play and draw 2 extra cards into hand
      const isDraw2 = movedCard.type === 'Action' && movedCard.subtype === 'Draw2'
      if (targetZone === 'Playarea' && isDraw2) {
        addGameLog(`Player: Played ${moved.subtype} (card removed, drew 2 extra)`)
        next[targetZone] = next[targetZone].filter(c => c.id !== moved.id);
        const extraCards = GAME_DECK.deal(2)
        if (next['Player hand'] && extraCards.length > 0) {
          next['Player hand'] = [...next['Player hand'], ...extraCards];
        }

        // Trigger draw2 overlay animation
        setCardAnimation(moved)
        setTimeout(() => setCardAnimation(null), 900)
      } else if (moved.subtype === 'Block' && gameState === 'CounterComputer') {
        // Block during CounterComputer: use shared handler
        handleBlockDuringCounterComputer()
      } else {
        // Only place the card if it's NOT being removed from play
        targetCards.push(moved)
        next[zoneNames[zoneIndex]] = targetCards
      }

      // Log action cards dropped via onZoneDrop
      if (moved.type === 'Action' && !isDraw2) {
        const subtypeDesc = moved.subtype === 'Block' ? 'Block' : moved.subtype === 'Steal' ? 'Steal' : `Play ${moved.subtype}`
        addGameLog(`Player: Played ${subtypeDesc}`)
      }

      if (targetZone === 'Player houses') {
        next[targetZone] = [...next[targetZone]].sort((a, b) => a.subtype - b.subtype)
      }

      // Check for victory/defeat after house card is placed
      checkVictoryOrDefeat(next)

      return next
    })

    setDraggedId(null)
    setHighlightZone(null)
  }

  function drawCard() {
    const card = GAME_DECK.remaining > 0 ? GAME_DECK.deal(1)[0] : null
    if (card) {
      setZones((prev) => ({ ...prev, 'Player hand': [...prev['Player hand'], card] }))
    }

    // If in Draw phase, transition to Bidding after drawing (or if deck is empty)
    if (gameState === 'Draw') {
      setTimeout(() => {
        setGameState('Bidding')
        addGameLog(card ? 'Game state: Bidding' : 'Deck depleted — Bidding starts')
      }, 1)
    }
  }

  function reshuffle() {
    const newDeck = new Deck().build().shuffle()
    GAME_DECK.pileActionMoney = [...newDeck.pileActionMoney]
    GAME_DECK.pileHouse = [...newDeck.pileHouse]
    clearTimeout(gameOverTimerRef.current)
    setRestartAvailable(false)
    setZones({
      'Computer hand': GAME_DECK.deal(5),
      'Computer houses': [],
      Playarea: [],
      Bidzone: [],
      Buttonzone: [],
      'Player hand': GAME_DECK.deal(5),
      'Player houses': [],
    })
    setRevealedComputerCards(new Set())
    setTimeout(() => {
      setGameState('Draw')
      addGameLog('Game restarted')
    }, 1)
  }

  useEffect(() => {
    addGameLog('Game started')
  }, [])

  // Countdown timer for CounterComputer state
  const timerRunningRef = useRef(false)
  const prevGameStateRef = useRef(null)

  function runComputerPlayLogic() {
    let gameEnded = false;
    const updatedZones = { ...zones }

    // Step 4: Resolve action cards from playarea during CounterComputer→ComputerPlay return
    const playAreaCards = [...(updatedZones['Playarea'] || [])]
    if (playAreaCards.length > 0) {
      const actionCard = playAreaCards[0] // Assume only one card
      const subtype = actionCard.subtype

      switch (subtype) {
        case 'Steal': {
          const targetCard = playareaCardTargetRef.current
          const playerHouses = [...(updatedZones['Player houses'] || [])]
          const stolenIdx = playerHouses.findIndex(c => c.id === targetCard.id)
          if (stolenIdx !== -1) {
            const stolenCard = playerHouses.splice(stolenIdx, 1)[0]
            updatedZones['Player houses'] = playerHouses
            updatedZones['Computer houses'] = [...updatedZones['Computer houses'], stolenCard]
          }
          addGameLog(`Computer: Steal ${targetCard.subtype} house from player`)
          setTimeout(() => {
            setTargetedCard(targetCard)
            setTimeout(() => setTargetedCard(null), 900)
          }, 1)
          break
        }
        case 'Joker': {
          const targetCard = playareaCardTargetRef.current
          const transformed = { ...actionCard, type: 'House', subtype: targetCard.subtype, colorCode: targetCard.colorCode }
          updatedZones['Computer houses'] = [...updatedZones['Computer houses'], transformed]
          addGameLog(`Computer: Joker transforms into House ${targetCard.subtype}`)
          setTimeout(() => {
            setTargetedCard(transformed)
            setTimeout(() => setTargetedCard(null), 900)
          }, 1)
          break
        }
        case 'Draw2': {
          const extraCards = GAME_DECK.deal(2)
          if (extraCards.length > 0) {
            updatedZones['Computer hand'] = [...(updatedZones['Computer hand'] || []), ...extraCards]
          }
          addGameLog(`Computer: ${subtype} played from playarea`)
          setTimeout(() => {
            setCardAnimation(actionCard)
            setTimeout(() => setCardAnimation(null), 900)
          }, 1)
          break
        }
      }

      gameEnded = checkVictoryOrDefeat(updatedZones)
      updatedZones['Playarea'] = []
      playareaCardTargetRef.current = null
    }

    // -------------------------------------
    // Priority to check action cards, and then ignore possible other cards
    let hasDraw2 = false
    let hasSteal = false
    let hasJoker = false

    // Step 1: Check computer hand for Draw2 — move to playarea (don't activate)
    let compHand = [...updatedZones['Computer hand']]
    const draw2Idx = compHand.findIndex((c) => c.type === 'Action' && c.subtype === 'Draw2')
    if (draw2Idx !== -1) {
      // Remove Draw2 from computer hand
      const draw2Card = compHand.splice(draw2Idx, 1)[0]
      updatedZones['Computer hand'] = compHand

      addGameLog('Computer: Has Draw2 — placed in playarea')
      updatedZones['Playarea'] = [...updatedZones['Playarea'], draw2Card]
      hasDraw2 = true
    }

    // Step 2: Check computer hand for Steal — needs 2 same computer houses and a match in player houses
    if (!hasDraw2) {
      const stealIdx = compHand.findIndex((c) => c.type === 'Action' && c.subtype === 'Steal')
      if (stealIdx !== -1) {
        const playerHouses = updatedZones['Player houses'] || []
        const compHouseCards = [...updatedZones['Computer houses']]
        const subtypeCounts = new Map()
        for (const c of compHouseCards) {
          if (c.type === 'House') subtypeCounts.set(c.subtype, (subtypeCounts.get(c.subtype) || 0) + 1)
        }
        // Find any subtype with exactly 2 in computer houses and exists in player houses
        for (const [subtype, count] of subtypeCounts) {
          if (count === 2) {
            const matchingHouses = playerHouses.filter(c => c.type === 'House' && c.subtype === subtype)
            if (matchingHouses.length >= 1) {
              // Store reference to the target House card for Steal resolution
              const stealTargetCard = matchingHouses[0]
              playareaCardTargetRef.current = stealTargetCard
              // Remove steal from computer hand
              const stealCard = compHand.splice(stealIdx, 1)[0]
              updatedZones['Computer hand'] = compHand

              addGameLog(`Computer: Has Steal — placed in playarea`)
              updatedZones['Playarea'] = [...updatedZones['Playarea'], stealCard]
              hasSteal = true
              break
            }
          }
        }
      }
    }

    // Step 3: Check computer hand for Joker + exactly 2 same house cards in computer houses
    if (!hasDraw2 && !hasSteal) {
      const compHand = [...updatedZones['Computer hand']]
      const jokerIdx = compHand.findIndex((c) => c.type === 'Action' && c.subtype === 'Joker')
      if (jokerIdx !== -1) {
        const compHouses = [...updatedZones['Computer houses']]
        const houseCounts = new Map()
        for (const c of compHouses) {
          if (c.type === 'House') houseCounts.set(c.subtype, (houseCounts.get(c.subtype) || 0) + 1)
        }
        for (const [subtype, count] of houseCounts) {
          // Found exactly 2 — Joker will make it 3
          if (count === 2) {
            const matchingPlayerHouses = compHouses.filter(c => c.type === 'House' && c.subtype === subtype)
            playareaCardTargetRef.current = matchingPlayerHouses[0];
            // Remove joker from computer hand
            const jokerCard = compHand.splice(jokerIdx, 1)[0]
            updatedZones['Computer hand'] = compHand

            addGameLog(`Computer: Has Joker — placed in playarea`)
            updatedZones['Playarea'] = [...updatedZones['Playarea'], jokerCard]
            hasJoker = true
            break
          }
        }
      }
    }

    setZones(updatedZones)
    return { hasDraw2, hasJoker, hasSteal, gameEnded }
  }

  // Timer and ComputerPlay logic — single effect to avoid race conditions
  useEffect(() => {
    const prev = prevGameStateRef.current

    if (gameState === 'CounterComputer' && prev !== 'CounterComputer') {
      setCountdown(5)
      timerRunningRef.current = true
      addGameLog('Timer started: 5s')
      timerRef.current = setInterval(() => {
        setCountdown(prevC => {
          if (prevC <= 1) {
            clearInterval(timerRef.current)
            timerRef.current = null
            timerRunningRef.current = false
            addGameLog('Timer expired — auto-advanced')
            setTimeout(() => setGameState('ComputerPlay'), 1)
            return 0
          }
          return prevC - 1
        })
      }, 1000)

    } else if (gameState === 'ComputerPlay' && prev !== 'ComputerPlay') {
      // ~1 second delay to let player see the card being dealt before computer acts
      setTimeout(() => {
        const { hasDraw2, hasJoker, hasSteal, gameEnded } = runComputerPlayLogic()
        if (!gameEnded) {
          if (hasDraw2 || hasJoker || hasSteal) {
            // Computer plays card to playarea - allow user to counter it
            setTimeout(() => setGameState('CounterComputer'), 1)
          } else {
            // Computer turns over, back to player (drawing cards)
            setTimeout(() => setGameState('Draw'), 1)
          }
        }
      }, 800)
    }

    prevGameStateRef.current = gameState

    return () => {
      if (gameState === 'CounterComputer') {
        clearInterval(timerRef.current)
        timerRef.current = null
        timerRunningRef.current = false
      }
    }
  }, [gameState])

  // Auto-scroll game log to bottom
  useEffect(() => {
    if (gameLogRef.current) {
      gameLogRef.current.scrollTop = gameLogRef.current.scrollHeight
    }
  }, [gameLog])

  function toggleReveal(id) {
    setRevealedComputerCards(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
        addGameLog('Looking at opponent\'s card is cheating!')
      }
      return next
    })
  }

  function toggleSidebar() {
    setSidebarOpen(prev => !prev)
  }

  const playerHousesGroups = computeGroups(zones['Player houses'])
  const computerHousesGroups = computeGroups(zones['Computer houses'])

  // Track locked transitions
  const prevLockedRef = useRef(new Set())
  useEffect(() => {
    const currentLockedIds = new Set()
    playerHousesGroups.forEach(g => { if (g.locked) g.cards.forEach(c => currentLockedIds.add(c.id)) })
    computerHousesGroups.forEach(g => { if (g.locked) g.cards.forEach(c => currentLockedIds.add(c.id)) })

    prevLockedRef.current.forEach(id => {
      if (!currentLockedIds.has(id)) {
        // Card unlocked — no log needed
      }
    })

    const newlyLocked = [...currentLockedIds].filter(id => !prevLockedRef.current.has(id))
    if (newlyLocked.length > 0) {
      // Separate newly locked cards by zone
      const playerLockedSubtypes = new Set()
      const computerLockedSubtypes = new Set()

      newlyLocked.forEach(id => {
        for (const g of playerHousesGroups) {
          if (g.locked && g.cards.some(c => c.id === id)) {
            const card = g.cards.find(c => c.id === id)
            if (card) playerLockedSubtypes.add(card.subtype)
            return
          }
        }
        for (const g of computerHousesGroups) {
          if (g.locked && g.cards.some(c => c.id === id)) {
            const card = g.cards.find(c => c.id === id)
            if (card) computerLockedSubtypes.add(card.subtype)
            return
          }
        }
      })

      const playerTypes = [...playerLockedSubtypes]
      if (playerTypes.length > 0) addGameLog(`Player: Cards locked: ${playerTypes.join(', ')}`)
      const compTypes = [...computerLockedSubtypes]
      if (compTypes.length > 0) addGameLog(`Computer: Cards locked: ${compTypes.join(', ')}`)
    }

    prevLockedRef.current = currentLockedIds
  }, [playerHousesGroups, computerHousesGroups])

  return (
    <>
      <button className={`sidebar-toggle ${sidebarOpen ? 'expanded' : 'collapsed'}`} onClick={toggleSidebar}>
        {sidebarOpen ? '‹' : '›'}
      </button>
      <div className="app-container">
        <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-content">
            <h2 style={{ fontSize: '28px', fontWeight: 'bold', marginBottom: '16px', lineHeight: 1.3, textAlign: 'center', textShadow: '0 10px 10px rgba(0,0,0,0.8)', color: '#fff' }}>
              House Bidding<br />AI Vibe Demo Game
            </h2>
            <label className="game-state-label">Game State:</label>
            <select className="game-state-select" value={gameState} onChange={(e) => {
              const newState = e.target.value;

              if (newState === 'Victory' || newState === 'Defeat') {
                goToEndState(newState);
                addGameLog(`Game state: ${newState}`);
              } else {
                setGameState(newState);
                addGameLog(`Game state: ${newState}`);
              }
            }}>
              {gameStates.map(state => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '6px', fontSize: '14px', cursor: 'pointer', color: '#fff' }}>
              <input type="checkbox" checked={globalRevealComputerCards} onChange={() => {
                setGlobalRevealComputerCards(prev => !prev)
                addGameLog(`Reveal computer cards: ${!globalRevealComputerCards ? 'ON' : 'OFF'}`)
              }} style={{ cursor: 'pointer', accentColor: '#aa3bff' }} />
              Reveal Computer Cards
            </label>
            <div className="sidebar-title">Game log</div>
            <div className="game-log-container" ref={gameLogRef}>
              {gameLog.map((entry, i) => (
                <div key={i} className="game-log-entry" dangerouslySetInnerHTML={{ __html: entry.replace(/^Player action:/, '<span className="log-prefix">Player action:</span>') }} />
              ))}
            </div>
            <button className="separator-btn" onClick={() => {
              addGameLog('---------------------')
            }}>Add separator</button>
            <h4 style={{ color: '#ccc', fontSize: '12px', margin: '16px 0 8px' }}>Test Cards</h4>
            <button className="test-btn" onClick={testAddActionToComputerHand}>Add Random Action Card → Computer Hand</button>
            <button className="test-btn" onClick={testAddActionToPlayerHand}>Add Random Action Card → Player Hand</button>
            <button className="test-btn" onClick={testAddHouseToComputerHouses}>Add Random House → Computer Houses</button>
            <button className="test-btn" onClick={testAddHouseToPlayerHouses}>Add Random House → Player Houses</button>
            <button className="separator-btn" onClick={reshuffle} style={{ marginTop: '16px' }}>Reshuffle Deck ({GAME_DECK.remaining} remaining)</button>
          </div>
        </div>
        <main className="page">
          {(() => {
            return zoneNames.map((name, i) => {
              // Bidzone and Buttonzone are rendered inline in the playarea row, skip them here
              if (name === 'Bidzone' || name === 'Buttonzone') return null

              if (name === 'Playarea') {
                return (
                  <div key={`playarea-row`} style={{ display: 'flex', gap: '24px', width: '100%', minHeight: 206 }}>
                    <div className="bidzone" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minHeight: 206 }}>
                      <h3 className="zone-label">Bidzone</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
                        {countdown > 0 ? (
                          <div style={{ color: '#ff6b6b', fontSize: '64px', fontWeight: 'bold' }}>
                            {countdown}s
                          </div>
                        ) : zones['Bidzone'].length > 0 ? (
                          zones['Bidzone'].map((card) => (
                            <CardItem
                              key={card.id}
                              card={card}
                              isDragging={false}
                              onDragStart={() => {}}
                              onDragOver={() => {}}
                              onDrop={() => {}}
                            />
                          ))
                        ) : null}
                      </div>
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <Zone
                        key="Playarea"
                        label="Playarea"
                        cards={zones['Playarea']}
                        zoneIndex={zoneNames.indexOf('Playarea')}
                        draggedId={draggedId}
                        highlightZone={highlightZone}
                        housesGroups={undefined}
                        isPlayarea={true}
                        isComputerHand={false}
                        isComputerHouses={false}
                        revealedComputerCards={undefined}
                        onToggleReveal={undefined}
                        onDraw={drawCard}
                        zones={zones}
                        gameState={gameState}
                        onGameAction={onGameAction}
                        onCardDragStart={onCardDragStart}
                        onCardDragOver={onCardDragOver}
                        onCardDrop={onCardDrop}
                        onZoneDrop={onZoneDrop}
                      />
                    </div>
                    <Zone
                      key="Buttonzone"
                      label="Buttonzone"
                      cards={zones['Buttonzone']}
                      zoneIndex={zoneNames.indexOf('Buttonzone')}
                      draggedId={draggedId}
                      highlightZone={highlightZone}
                      housesGroups={undefined}
                      isPlayarea={false}
                      isComputerHand={false}
                      isComputerHouses={false}
                      revealedComputerCards={undefined}
                      onToggleReveal={undefined}
                      zones={zones}
                      buttonzone={true}
                      playAreaCards={zones['Playarea']}
                      onDraw={drawCard}
                      gameState={gameState}
                      restartAvailable={restartAvailable}
                      onGameAction={onGameAction}
                      onCardDragStart={onCardDragStart}
                      onCardDragOver={onCardDragOver}
                      onCardDrop={onCardDrop}
                      onZoneDrop={onZoneDrop}
                    />
                  </div>
                )
              }

              return (
                <Zone
                  key={name}
                  label={name}
                  cards={zones[name]}
                  zoneIndex={i}
                  draggedId={draggedId}
                  highlightZone={highlightZone}
                  housesGroups={name === 'Player houses' ? playerHousesGroups : name === 'Computer houses' ? computerHousesGroups : undefined}
                  isPlayarea={false}
                  isComputerHand={name === 'Computer hand'}
                  isComputerHouses={name === 'Computer houses'}
                  revealedComputerCards={name === 'Computer hand' ? revealedComputerCards : undefined}
                  onToggleReveal={name === 'Computer hand' ? toggleReveal : undefined}
                  globalRevealComputerCards={name === 'Computer hand' ? globalRevealComputerCards : undefined}
                  onDraw={undefined}
                  zones={undefined}
                  gameState={gameState}
                  onGameAction={onGameAction}
                  onCardDragStart={onCardDragStart}
                  onCardDragOver={onCardDragOver}
                  onCardDrop={onCardDrop}
                  onZoneDrop={onZoneDrop}
                />
              )
            })
          })()}

          {targetedCard && (
            <div className="stolen-card-overlay">
              <div className={`card card-${targetedCard.type.toLowerCase()}`} style={{ borderColor: targetedCard.colorCode, backgroundColor: targetedCard.colorCode + '20', transform: 'scale(1.8)' }}>
                <div className="card-content">
                  {targetedCard.type === 'House' && (
                    <svg viewBox="0 0 60 70" className="house-icon-steal">
                      <polygon points="30,5 5,40 55,40" fill="none" stroke={targetedCard.colorCode} strokeWidth="2"/>
                      <rect x="10" y="40" width="40" height="25" fill="none" stroke={targetedCard.colorCode} strokeWidth="2"/>
                    </svg>
                  )}
                  <div className="card-value" style={{ color: targetedCard.colorCode }}>{targetedCard.subtype}</div>
                </div>
              </div>
            </div>
          )}

          {cardAnimation && (
            <div className="draw2-overlay">
              <div className="card card-action" style={{ borderColor: '#ff6b6b', backgroundColor: 'rgba(255, 107, 107, 0.15)', transform: 'scale(1.8)' }}>
                <div className="card-content">
                  <div className="card-value card-value-action" style={{ color: '#ff6b6b' }}>{cardAnimation.subtype}</div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  )
}

export default App
