export interface Task {
  id: string
  text: string
  completed: boolean
  order: number
  completedIn?: number // seconds it took to complete
}

export interface Room {
  id: string
  name: string
  emoji: string
  colorFrom: string
  colorTo: string
  textColor: string
  tasks: Task[]
  order: number
}

export interface ActiveTask {
  roomId: string
  taskId: string
  startedAt: number // timestamp
}
