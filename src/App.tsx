import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import type { Room, ActiveTask } from './types'
import { defaultRooms } from './data/defaultRooms'
import { useLocalStorage } from './hooks/useLocalStorage'
import { useSound } from './hooks/useSound'
import { track } from './lib/analytics'
import RoomCard from './components/RoomCard'
import AddRoomModal from './components/AddRoomModal'
import ActiveTaskCards from './components/ActiveTaskCards'
import CelebrationOverlay from './components/CelebrationOverlay'

export default function App() {
  const [rooms, setRooms] = useLocalStorage<Room[]>('passover-rooms-v3', defaultRooms)
  const [activeTasks, setActiveTasks] = useLocalStorage<ActiveTask[]>('passover-active-tasks', [])
  const [modalOpen, setModalOpen] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const [celebrationText, setCelebrationText] = useState('')
  const { pop, ding, whoosh, fanfare, thud } = useSound()

  // Overall progress
  const totalTasks = rooms.reduce((sum, r) => sum + r.tasks.length, 0)
  const completedTasks = rooms.reduce((sum, r) => sum + r.tasks.filter(t => t.completed).length, 0)
  const overallProgress = totalTasks === 0 ? 0 : completedTasks / totalTasks

  const handleStartTask = useCallback((roomId: string, taskId: string) => {
    pop()
    if (activeTasks.some(at => at.roomId === roomId && at.taskId === taskId)) return
    setActiveTasks(prev => [...prev, { roomId, taskId, startedAt: Date.now() }])
    const room = rooms.find(r => r.id === roomId)
    track('task_started', { room: room?.name, task: room?.tasks.find(t => t.id === taskId)?.text })
  }, [pop, activeTasks, rooms])

  const handleStopTask = useCallback((roomId: string, taskId: string) => {
    const room = rooms.find(r => r.id === roomId)
    const task = room?.tasks.find(t => t.id === taskId)
    if (task) {
      fanfare()
      setCelebrationText(task.text)
      setCelebrating(true)
      const activeEntry = activeTasks.find(at => at.roomId === roomId && at.taskId === taskId)
      const elapsed = activeEntry ? Math.floor((Date.now() - activeEntry.startedAt) / 1000) : undefined
      track('task_completed', { room: room?.name, task: task.text, elapsed_seconds: elapsed })
      setRooms(prev =>
        prev.map(r =>
          r.id === roomId
            ? { ...r, tasks: r.tasks.map(t => t.id === taskId ? { ...t, completed: true, completedIn: elapsed } : t) }
            : r
        )
      )
    }
    setActiveTasks(prev => prev.filter(at => !(at.roomId === roomId && at.taskId === taskId)))
  }, [rooms, fanfare, setRooms, activeTasks])

  const handleToggleTask = useCallback((roomId: string, taskId: string) => {
    // If this task is active, stop it
    const isActive = activeTasks.some(at => at.roomId === roomId && at.taskId === taskId)
    if (isActive) {
      handleStopTask(roomId, taskId)
      return
    }
    setRooms(prev =>
      prev.map(room =>
        room.id === roomId
          ? { ...room, tasks: room.tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t) }
          : room
      )
    )
  }, [activeTasks, handleStopTask, setRooms])

  const handleAddTask = useCallback((roomId: string, text: string) => {
    setRooms(prev =>
      prev.map(room =>
        room.id === roomId
          ? { ...room, tasks: [...room.tasks, { id: crypto.randomUUID(), text, completed: false, order: room.tasks.length }] }
          : room
      )
    )
  }, [setRooms])

  const handleDeleteTask = useCallback((roomId: string, taskId: string) => {
    setActiveTasks(prev => prev.filter(at => !(at.roomId === roomId && at.taskId === taskId)))
    setRooms(prev =>
      prev.map(room =>
        room.id === roomId
          ? { ...room, tasks: room.tasks.filter(t => t.id !== taskId) }
          : room
      )
    )
  }, [setRooms])

  const handleAddRoom = useCallback((name: string, emoji: string, colorFrom: string, colorTo: string, textColor: string) => {
    track('room_added', { name })
    setRooms(prev => [
      ...prev,
      { id: crypto.randomUUID(), name, emoji, colorFrom, colorTo, textColor, tasks: [], order: prev.length },
    ])
  }, [setRooms])

  const handleDeleteRoom = useCallback((roomId: string) => {
    setActiveTasks(prev => prev.filter(at => at.roomId !== roomId))
    setRooms(prev => prev.filter(r => r.id !== roomId))
  }, [setRooms])

  return (
    <div className="min-h-screen bg-[#0F0F1A] text-gray-100 relative overflow-hidden">
      <CelebrationOverlay
        active={celebrating}
        taskText={celebrationText}
        onDismiss={() => setCelebrating(false)}
      />

      {/* Neon floating particles */}
      {Array.from({ length: 20 }).map((_, i) => (
        <div
          key={i}
          className="absolute rounded-full animate-float-up pointer-events-none"
          style={{
            left: `${(i * 5 + 2.5) % 100}%`,
            width: `${3 + (i % 4)}px`,
            height: `${3 + (i % 4)}px`,
            background: ['#8B5CF6', '#EC4899', '#06B6D4', '#F59E0B', '#EF4444', '#10B981'][i % 6],
            boxShadow: `0 0 ${8 + (i % 5) * 2}px currentColor`,
            animationDuration: `${8 + (i % 8) * 1.5}s`,
            animationDelay: `${(i % 10) * 0.8}s`,
            bottom: '-10px',
            opacity: 0.4,
          }}
        />
      ))}

      {/* Grid background */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(rgba(139,92,246,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(139,92,246,0.5) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }}
      />

      <div className="max-w-7xl mx-auto px-6 py-8 relative z-10">
        {/* Top bar: tip + holiday greeting */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="flex items-center justify-between mb-6"
        >
          <span className="text-sm text-gray-500">חג פסח שמח 🍷 ממשפחת גרוסמן</span>
          <motion.div
            animate={{ boxShadow: ['0 0 15px rgba(139,92,246,0.1)', '0 0 25px rgba(139,92,246,0.25)', '0 0 15px rgba(139,92,246,0.1)'] }}
            transition={{ repeat: Infinity, duration: 3 }}
            className="flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white/[0.04] border border-white/10 text-gray-400 text-sm"
          >
            <span className="text-lg">📺</span>
            <span>טיפ: הקרינו על הטלוויזיה בסלון לחוויה הכי טובה!</span>
          </motion.div>
        </motion.div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-6"
        >
          <h1 className="text-5xl md:text-7xl font-black bg-gradient-to-l from-purple-400 via-pink-400 to-orange-400 bg-clip-text text-transparent">
            ניקיון פסח ✨
          </h1>
        </motion.div>

        {/* Overall progress */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-2xl mx-auto mb-6"
        >
          <div className="flex justify-between text-sm text-gray-400 mb-2">
            <span>{completedTasks}/{totalTasks} משימות הושלמו</span>
            <span className="font-mono">{Math.round(overallProgress * 100)}%</span>
          </div>
          <div className="w-full h-3 rounded-full bg-white/5 overflow-hidden border border-white/5">
            <motion.div
              className="h-full rounded-full"
              style={{
                background: 'linear-gradient(90deg, #8B5CF6, #EC4899, #F59E0B)',
                boxShadow: '0 0 20px rgba(139, 92, 246, 0.4)',
              }}
              animate={{ width: `${overallProgress * 100}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </div>
        </motion.div>

        {/* Active task cards at top */}
        <ActiveTaskCards
          activeTasks={activeTasks}
          rooms={rooms}
          onStop={handleStopTask}
          onPlayPop={pop}
        />

        {/* Divider between status and rooms */}
        <div className="relative my-10">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full h-px bg-gradient-to-l from-transparent via-purple-500/20 to-transparent" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-[#0F0F1A] px-4 text-sm text-gray-500 font-medium">חדרים</span>
          </div>
        </div>

        {/* Room grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rooms
            .sort((a, b) => a.order - b.order)
            .map((room, i) => (
              <motion.div
                key={room.id}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <RoomCard
                  room={room}
                  isActiveRoom={activeTasks.some(at => at.roomId === room.id)}
                  activeTaskIds={activeTasks.filter(at => at.roomId === room.id).map(at => at.taskId)}
                  onStartTask={handleStartTask}
                  onToggleTask={handleToggleTask}
                  onAddTask={handleAddTask}
                  onDeleteTask={handleDeleteTask}
                  onDeleteRoom={handleDeleteRoom}
                  onPlayPop={pop}
                  onPlayDing={ding}
                  onPlayWhoosh={whoosh}
                  onPlayThud={thud}
                />
              </motion.div>
            ))}

          {/* Add room */}
          <motion.button
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: rooms.length * 0.06 }}
            whileHover={{ scale: 1.03, y: -4 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => { pop(); setModalOpen(true) }}
            className="w-full rounded-3xl min-h-[180px] flex flex-col items-center justify-center border-2 border-dashed border-white/10 text-gray-500 hover:text-purple-400 hover:border-purple-500/30 transition-all cursor-pointer bg-white/[0.02] hover:bg-white/[0.04]"
          >
            <motion.span
              className="text-5xl mb-2"
              animate={{ rotate: [0, 90, 0] }}
              transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
            >
              +
            </motion.span>
            <span className="text-lg font-semibold">הוסף חדר</span>
          </motion.button>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="flex justify-end items-center gap-2 mt-12 text-gray-600 text-sm"
        >
          <span>נבנה ע״י Omri Grossman</span>
          <a
            href="https://www.linkedin.com/in/omri-grossman-58384511b/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-500 hover:text-blue-400 transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
            </svg>
          </a>
        </motion.div>
      </div>

      <AddRoomModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAdd={handleAddRoom}
        onPlayPop={pop}
        onPlayWhoosh={whoosh}
      />
    </div>
  )
}
