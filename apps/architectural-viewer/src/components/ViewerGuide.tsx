import { CircleHelp } from 'lucide-react'
import { Button } from './ui/button'
import { Picker } from './Picker'

const tips: Record<string, string> = {
  home: 'Drag to orbit and pinch to zoom. Choose a place below the model or open Menu to explore the studies.',
  campus:
    'Select a building label to see its details. Choose Tree building, then Open interior to go inside.',
  walk: 'Move with the pad and drag the scene to look around. Choose Exit Walk to return to your previous view and floor.',
  interior:
    'Choose Floors to change levels. Pick a label or find a space in Rooms, then choose Walk here to enter.',
  plan: 'Drag to pan and pinch to zoom. Choose a room label or find a space in Rooms to inspect it.',
  exploded: 'Choose a plate to inspect its level, then open that floor in the building.',
  structure:
    'Switch between Assembly, Floor, Plan and Exploded. Select a member to inspect it. Choose Building to leave Structure.',
  services:
    'Choose a network to see its route. Risers shows aligned stacks across floors. S1 and S2 focus on the west shafts.',
  stairs:
    'Choose Walk up or Walk down to follow the east stair. Pause along the way or switch to Free walk.',
  elevator:
    'Call the elevator and choose a stop. At arrival, choose Walk out to explore the floor.',
  lighting:
    'Open Lighting to adjust the time of day. Use Play to follow the sun or choose Studio to restore the white model.',
}

const controls = {
  'Floors and rooms':
    'Choose Floors to switch levels without losing your view of the tree. On a phone, Rooms lists every space on the selected floor. In the floor panel, use Find a space or filter by Support rooms for restrooms, storage and services.',
  Walk: 'Choose Walk here in a room or select Walk above the model. Use the pad to move, drag to look and choose Exit Walk to leave. Select a support room to open or close its door. The two ground entrances lead outside.',
  'Stairs and elevator':
    'The elevator serves L00 through L03. Select a stop to board and ride automatically, then choose Walk out. For the roof garden, go to L03 and choose Stairs, then Walk up. Each storey has two runs of 14 risers and a landing halfway up at +2.50 m.',
  'Camera and layers':
    'Drag to orbit in Interior or pan in Plan. Pinch to zoom. Use Layers to hide furniture, planting, people or labels. On L01 through RF, Look through openings reveals the floor below through the atrium and stairwell. Walk always shows the openings.',
  Capture: 'Save image exports the model as a PNG without interface labels.',
}
const studies = {
  Climate:
    'Choose a weather moment or scrub the timeline. Play a 24 or 48 hour run, change the dome and inspect the automated responses.',
  Energy:
    'Compare ventilation, heat, façade, solar and battery views. Change the wind, time or dome enclosure. Select an hour on the chart. Play animates the air paths. Results use illustrative weather and load assumptions.',
  'Water cycle':
    'Trace rainwater, inspect the cistern and review drip irrigation. Adjust the event depth and starting level, then play the flow. The dome and exposed decks are alternative scenarios.',
  Lighting:
    'Drag across the sun chart or press Play. Compare the equinox and solstices at an illustrative latitude of 23.5° south with project north. Times are solar. Amber shows direct sun and blue shows shade. Artificial lights lets you adjust individual groups. Closing the panel keeps the lighting.',
  Landscape:
    'Choose a terrace or garden, then Orbit or Plan. Walk here opens a viewpoint on the deck or near a terrace door. Hide a bed to hide its plants. Blue arrows follow drainage. Green lines show drip irrigation. These are proposed connections.',
  'Tree & atrium':
    'Choose Crown and hide Foliage to see branches. Atrium garden and Exposed roots cut the trunk at L01. Hide Understory to see the root flare. Walk by the garden starts at the L00 railing.',
  Envelope:
    'Switch between Exterior and Cutaway or hide individual layers. Select an entrance or terrace door to inspect it. Walk here positions you on the approach. Doors open automatically in Walk and close after you leave.',
  Structure:
    'Select a member for its dimensions. Choose a family to isolate it or use the eye to hide it. Choose L01 east or L02 southwest to trace a bay to its pad. Each floor includes its supports below. L00 shows the pads and a provisional 8 m root reserve. Exploded adds 8 m between floors for display.',
  Services: tips.services,
}

const shortcuts = {
  View: '1–5 for Interior, Plan, Walk, Exploded and Campus. Use [ and ] for floors, I for isometric, R to fit the model and Esc to return.',
  Camera:
    'Drag to orbit, Shift-drag to pan and scroll to zoom. In Walk, move with WASD and look with the arrow keys. Press E near a support room door to operate it.',
  Studies:
    'C for Climate, N for Energy, H for Water cycle, L for Lighting, G for Landscape, T for Tree & atrium, F for Envelope and S for Structure outside Walk.',
}

function GuideSection({ title, items }: { title: string; items: Record<string, string> }) {
  return (
    <details className="border-0 border-t border-solid border-[#dce5df]">
      <summary className="cursor-pointer px-2 py-4 text-[15px] font-semibold">{title}</summary>
      <dl className="px-2 text-[14px] leading-relaxed">
        {Object.entries(items).map(([name, detail]) => (
          <div key={name} className="mb-4">
            <dt className="font-semibold text-primary">{name}</dt>
            <dd className="mt-1 ml-0">{detail}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

export function ViewerGuide({ view, name }: { view: string; name: string }) {
  return (
    <Picker
      id="guide"
      title="Viewer guide"
      description={name}
      trigger={
        <Button
          id="help"
          variant="ghost"
          size="icon"
          title="Viewer guide"
          aria-label="Viewer guide"
        >
          <CircleHelp />
        </Button>
      }
    >
      <p className="mb-4 rounded-xl bg-accent p-4 text-[15px] leading-relaxed font-medium text-primary">
        {tips[view] ??
          'Select the study title to expand its controls. Choose Building to return to the model or Menu to switch studies.'}
      </p>
      <GuideSection title="Exploring the building" items={controls} />
      <GuideSection title="Building studies" items={studies} />
      <GuideSection
        title="Keyboard shortcuts"
        items={
          view === 'home'
            ? {
                Home: 'With the model focused, use the arrow keys to orbit and Home to reset the view.',
              }
            : shortcuts
        }
      />
      <p className="mt-4 px-2 text-xs leading-relaxed text-muted-foreground">
        P03.11 · EC-LOCAL · Metres · Structural concept only. No load or foundation design. The
        elevator and staircase are simulations for spatial review. The isolated tree is shown in
        section.
      </p>
    </Picker>
  )
}
