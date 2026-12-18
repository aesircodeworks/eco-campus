import { ChevronRight, DoorOpen } from 'lucide-react'
import { Picker } from './Picker'
import { Button } from './ui/button'
import { SheetClose } from './ui/sheet'

type Room = { spaceIdentifier: string; referenceCode: string; spaceName: string }
type Props = { level: string; rooms: Room[]; select: (id: string) => void }

export function RoomFinder({ level, rooms, select }: Props) {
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
        <SheetClose asChild key={room.spaceIdentifier}>
          <Button
            className="w-full justify-between text-left"
            variant="ghost"
            data-space-identifier={room.spaceIdentifier}
            title={room.referenceCode}
            onClick={() => select(room.spaceIdentifier)}
          >
            {room.spaceName}
            <ChevronRight />
          </Button>
        </SheetClose>
      ))}
    </Picker>
  )
}
