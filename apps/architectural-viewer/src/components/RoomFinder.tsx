import { createRoot } from 'react-dom/client'
import { ChevronRight, DoorOpen } from 'lucide-react'
import { Picker } from './Picker'
import { Button } from './ui/button'
import { SheetClose } from './ui/sheet'

type Room = { id: string; title: string }
type Props = { level: string; rooms: Room[]; select: (id: string) => void }

function RoomFinder({ level, rooms, select }: Props) {
  return (
    <Picker
      id="roomList"
      title={'Rooms · ' + level}
      description="Choose a space on this floor."
      trigger={
        <Button id="findRooms" variant="secondary" className="px-2 text-[13px]">
          <DoorOpen />
          Rooms ({rooms.length})
        </Button>
      }
    >
      {rooms.map((room) => (
        <SheetClose asChild key={room.id}>
          <Button
            className="w-full justify-between text-left"
            variant="ghost"
            onClick={() => select(room.id)}
          >
            {room.title}
            <ChevronRight />
          </Button>
        </SheetClose>
      ))}
    </Picker>
  )
}

export function mountRoomFinder(select: Props['select']) {
  const root = createRoot(document.getElementById('roomFinder')!)
  return {
    update: (level: string, rooms: Room[]) =>
      root.render(<RoomFinder level={level} rooms={rooms} select={select} />),
    dispose: () => root.unmount(),
  }
}
