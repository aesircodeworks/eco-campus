import { Control, Panel, Readout, NativeSelect } from './Controls'
import { Card } from './ui/card'
import type { ReactNode } from 'react'
import { ClimatePanel, ClimateBar } from '../layers/climate/controls'
import { WaterPanel, WaterBar } from '../layers/water/controls'
import { EnergyPanel, EnergyBar } from '../layers/energy/controls'
import { LightingPanel } from '../layers/lighting/controls'
import {
  type LucideIcon,
  ArrowRight,
  ArrowUpDown,
  Box,
  Building2,
  ChevronUp,
  Cuboid,
  DoorOpen,
  Footprints,
  Layers,
  Map,
  Minus,
  PanelsTopLeft,
  Plus,
  Scan,
  Sprout,
  Trees,
  X,
} from 'lucide-react'
function FloorsControls() {
  return (
    <Panel as="section" id="storeys" className="float">
      <div className="floor-heading">
        <Control id="storeyToggle" aria-controls="storeyBody" aria-expanded="true">
          <Building2 />
          <span>Floors</span>
          <small>
            <Readout name="floorName">L00</Readout>
          </small>
          <ChevronUp />
        </Control>
        <div id="roomFinder">
          <Readout name="roomFinder" />
        </div>
      </div>
      <Panel id="storeyBody">
        <div id="floors" aria-label="Floor selector">
          <Readout name="floors" />
        </div>
        <Panel id="scope" role="group" aria-label="Space filter">
          <Control id="allSpaces" aria-pressed="true">
            All spaces
          </Control>
          <Control id="supportOnly" aria-pressed="false">
            Support rooms
          </Control>
        </Panel>
        <div id="directory">
          <Map />
          <NativeSelect defaultValue="" id="spaces" aria-label="Find a space on this level">
            <Readout name="spaces" />
          </NativeSelect>
          <ChevronUp />
        </div>
        <div id="spec">
          <Readout name="spec" />
        </div>
        <Panel id="frameSummary" hidden>
          <Readout name="frameSummary" />
        </Panel>
        <Panel id="frameKey" hidden>
          <Readout name="frameKey" />
        </Panel>
        <Panel id="bayExamples" hidden>
          <Control id="bay1" title="Trace the east bay to its pad">
            L01 east
          </Control>
          <Control id="bay2" title="Trace the southwest bay to its pad">
            L02 southwest
          </Control>
        </Panel>
      </Panel>
      <Control id="seeBelow" role="switch" aria-checked="false" disabled>
        <Layers />
        Look through openings<span className="switch"></span>
      </Control>
      <div id="verticalTools" role="group" aria-label="Vertical circulation">
        <Control id="stairs" aria-pressed="false" title="Inspect the east stair">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2 20h5v-5h5v-5h5V5h5M3 11l7-7H5m5 0v5" />
          </svg>
          Stairs
        </Control>
        <Panel as="span" id="roofNote" hidden>
          Stairs only
        </Panel>
        <Control id="elevator" aria-pressed="false" title="Call the west elevator">
          <ArrowUpDown />
          Elevator
        </Control>
      </div>
    </Panel>
  )
}
type LayerPanelProps = {
  name: 'envelope' | 'frame' | 'deck' | 'tree'
  icon: LucideIcon
  title: string
  children: ReactNode
}
function LayerPanel({ name, icon: Icon, title, children }: LayerPanelProps) {
  return (
    <Card asChild>
      <Panel as="section" id={name + 'Panel'} className="overflow-hidden" aria-label={title} hidden>
        <Control
          id={name + 'Toggle'}
          className="w-full whitespace-nowrap text-[14px] font-[660] max-md:min-h-[44px] md:text-[16px] [&_svg:last-child]:ml-auto [&_svg:last-child]:w-4 aria-[expanded=false]:[&_svg:last-child]:rotate-180"
          aria-expanded
          aria-controls={name + 'Body'}
        >
          <Icon />
          {title}
          <ChevronUp />
        </Control>
        <Panel id={name + 'Body'} className="border-0 border-t border-solid border-foreground/15">
          {children}
        </Panel>
      </Panel>
    </Card>
  )
}
function EnvelopeControls() {
  return (
    <LayerPanel name="envelope" icon={PanelsTopLeft} title="Envelope">
      <div className="skinViews" role="group" aria-label="Envelope view">
        <Control id="skinFull" aria-pressed="true">
          Exterior
        </Control>
        <Control id="skinCut" aria-pressed="false">
          Cutaway
        </Control>
      </div>
      <div id="skinParts">
        <Readout name="skinParts" />
      </div>
      <Control className="treeAction" id="studyTree" title="Tree and atrium (T)">
        <Trees />
        Tree &amp; atrium
      </Control>
      <div className="entryLinks">
        <h2>Entrances</h2>
        <div id="entryList">
          <Readout name="entryList" />
        </div>
        <label htmlFor="terraces">
          <DoorOpen />
          <NativeSelect defaultValue="" id="terraces" aria-label="Inspect a terrace door">
            <option value="" disabled>
              Terrace doors (6)
            </option>
            <Readout name="terraces" />
          </NativeSelect>
          <ChevronUp />
        </label>
      </div>
      <Control id="returnInside">
        <ArrowRight />
        Return to interiors
      </Control>
    </LayerPanel>
  )
}
function StructureControls() {
  return (
    <LayerPanel name="frame" icon={Cuboid} title="Structure">
      <div id="frameFamilies">
        <Readout name="frameFamilies" />
      </div>
      <div id="frameTools">
        <Control id="slabFinish" aria-pressed="false">
          Solid slabs
        </Control>
        <Control id="frameReset">Show all</Control>
      </div>
      <Control id="backModel">
        <ArrowRight />
        Return to interiors
      </Control>
    </LayerPanel>
  )
}
function LandscapeControls() {
  return (
    <LayerPanel name="deck" icon={Sprout} title="Landscape">
      <div className="skinViews" id="deckLevels" role="group" aria-label="Landscape level">
        <Control id="deck-RF" title="Roof garden">
          RF
        </Control>
        <Control id="deck-L01" title="Coworking terrace">
          L01
        </Control>
        <Control id="deck-L02" title="Review terraces">
          L02
        </Control>
      </div>
      <h2 id="deckTitle">
        <Readout name="deckTitle" />
      </h2>
      <div id="deckSummary">
        <Readout name="deckSummary" />
      </div>
      <div className="skinViews" role="group" aria-label="Landscape projection">
        <Control id="deckOrbit">
          <Box />
          Orbit
        </Control>
        <Control id="deckPlan">
          <Map />
          Plan
        </Control>
      </div>
      <div id="deckParts" role="group" aria-label="Landscape layers">
        <Readout name="deckParts" />
      </div>
      <Panel id="waterNote" hidden>
        <Panel id="drainKey">
          <Readout name="drainKey" />
        </Panel>
        <Panel id="dripKey">
          <Readout name="dripKey" />
        </Panel>
        Concept routes to connection points
      </Panel>
      <div className="deckSelect">
        <NativeSelect aria-label="Explore outdoor spaces" id="deckPlaces">
          <Readout name="deckPlaces" />
        </NativeSelect>
        <Control id="deckReset" title="Show whole deck" aria-label="Show whole deck">
          <Scan />
        </Control>
      </div>
      <Panel id="bedNote" hidden>
        <Readout name="bedNote" />
      </Panel>
      <Control id="deckWalk" className="treeAction">
        <Footprints />
        Walk here
      </Control>
    </LayerPanel>
  )
}
function TreeControls() {
  return (
    <LayerPanel name="tree" icon={Trees} title="Tree &amp; atrium">
      <div id="treeViews" role="group" aria-label="Tree views">
        <Readout name="treeViews" />
      </div>
      <div id="treeParts" role="group" aria-label="Tree layers">
        <Readout name="treeParts" />
      </div>
      <div className="treeFacts">
        <span>T01</span>
        <span>
          36 m tall
          <br />
          16 m atrium diameter
        </span>
      </div>
      <Control className="treeAction" id="walkGarden">
        <Footprints />
        Walk by the garden
      </Control>
      <Control className="treeAction" id="treeExterior">
        <PanelsTopLeft />
        View in building
      </Control>
    </LayerPanel>
  )
}
function LayersControls() {
  return (
    <Panel as="section" id="layers" className="float">
      <Control id="layersToggle" aria-controls="layersContent" aria-expanded="true">
        <Layers />
        <span>Layers</span>
        <ChevronUp />
      </Control>
      <Panel id="layersContent">
        <div id="layerOptions">
          <Readout name="layerOptions" />
        </div>
      </Panel>
    </Panel>
  )
}
function ServicesControls() {
  return (
    <Panel as="aside" className="float" id="servicePanel" hidden aria-label="Building services">
      <div className="serviceHead">
        <strong>Building services</strong>
        <Control className="icon" id="closeServices" aria-label="Close services">
          <X />
        </Control>
      </div>
      <div id="networks">
        <Readout name="networks" />
      </div>
      <div id="traces">
        <Readout name="traces" />
      </div>
      <div id="views">
        <Control id="floormap">Floor plan</Control>
        <Control id="riser">Risers</Control>
      </div>
      <div id="shaftControls">
        <Control id="northShaft">S1 · North</Control>
        <Control id="southShaft">S2 · South</Control>
      </div>
      <p id="systemNote">
        <Readout name="systemNote" />
      </p>
    </Panel>
  )
}
function JourneyControls() {
  return (
    <Panel as="section" id="journey" className="float" aria-label="Vertical circulation" hidden>
      <div className="journeyHeader">
        <div>
          <strong id="routeName">
            <Readout name="routeName" />
          </strong>
          <small id="routeStatus" role="status">
            <Readout name="routeStatus" />
          </small>
        </div>
        <span id="routeReading">
          <Readout name="routeReading" />
        </span>
        <Control
          className="icon"
          id="closeRoute"
          aria-label="End guided view"
          title="End guided view"
        >
          <X />
        </Control>
      </div>
      <Panel id="stairControls">
        <Control id="downStair" />
        <Control id="upStair" />
        <Control id="pauseStair">Pause</Control>
        <Control id="freeWalk">Free walk</Control>
      </Panel>
      <Panel id="elevatorControls">
        <div id="stops" aria-label="Destination floor">
          <Readout name="stops" />
        </div>
        <Control id="rideAction" />
      </Panel>
      <div id="routeProgress">
        <div></div>
      </div>
    </Panel>
  )
}
export function Building({ children }: { children: ReactNode; view: string }) {
  return (
    <>
      {children}
      <div id="labels">
        <Readout name="tags" />
        <Readout name="datum" />
        <Readout name="frameDrawing" />
        <Control id="entryPin" className="tag" hidden />
        <Panel id="deckPins">
          <Readout name="deckPins" />
        </Panel>
      </div>
      {[0, 1, 2].map((i) => (
        <span key={i} className="rainTag pointer-events-none" hidden id={'probe-' + i}>
          <Readout name={'probe-' + i} />
        </span>
      ))}
      <Panel id="ecPins" hidden>
        <Readout name="ecPins" />
      </Panel>
      <Panel className="float" id="ecBar" hidden>
        <EnergyBar />
      </Panel>
      <Panel id="climateStage" hidden>
        <ClimateBar />
      </Panel>
      <Panel id="waterTags" hidden>
        <Readout name="waterTags" />
      </Panel>
      <Panel id="waterBar" className="float" hidden>
        <WaterBar />
      </Panel>
      <div id="sidebar">
        <Panel as="section" className="float" id="climatePanel" aria-label="Climate study" hidden>
          <ClimatePanel />
        </Panel>
        <Panel as="section" className="float" id="energyPanel" aria-label="Energy study" hidden>
          <EnergyPanel />
        </Panel>
        <Panel
          as="section"
          className="float"
          id="waterPanel"
          aria-label="Rainwater and irrigation"
          hidden
        >
          <WaterPanel />
        </Panel>
        <Panel as="section" className="float" id="lightPanel" aria-label="Lighting study" hidden>
          <LightingPanel />
        </Panel>
        <LandscapeControls />
        <TreeControls />
        <EnvelopeControls />
        <FloorsControls />
        <StructureControls />
        <LayersControls />
      </div>
      <Control id="compass" title="Face project north" aria-label="Face project north">
        <svg viewBox="0 0 88 88" aria-hidden="true">
          <circle
            cx="44"
            cy="44"
            r="34"
            fill="var(--paper)"
            opacity=".88"
            stroke="var(--ink)"
            strokeOpacity=".16"
          />
          <g id="needle">
            <circle
              cx="44"
              cy="44"
              r="28"
              stroke="currentColor"
              strokeWidth="4"
              strokeDasharray=".85 6.48"
              fill="none"
              opacity=".5"
            />
            <path d="M44 21 52 49 44 44 36 49Z" fill="currentColor" />
            <path d="M44 67 52 49 44 44 36 49Z" fill="var(--ink)" fillOpacity=".28" />
            <text x="44" y="10" textAnchor="middle">
              N
            </text>
          </g>
        </svg>
      </Control>
      <div id="zoom">
        <div className="float stack">
          <Control className="icon" id="plus" title="Zoom in (+)" aria-label="Zoom in">
            <Plus />
          </Control>
          <Control className="icon" id="minus" title="Zoom out (−)" aria-label="Zoom out">
            <Minus />
          </Control>
        </div>
        <Control
          className="float icon"
          id="iso"
          title="Isometric view (I)"
          aria-label="Isometric view"
        >
          <Box />
        </Control>
        <Control className="float icon" id="reset" title="Reset view (R)" aria-label="Reset view">
          <Scan />
        </Control>
      </div>
      <div id="scale">
        <span>0</span>
        <span id="distance">
          <Readout name="distance">20 m</Readout>
        </span>
        <div></div>
      </div>
      <div id="hint">
        <Readout name="hint" />
      </div>
      <Control id="roomAction" hidden>
        <DoorOpen />
        <span>
          <Readout name="roomActionLabel" />
        </span>
      </Control>
      <Control id="liftCall" hidden>
        <ArrowUpDown /> Call elevator
      </Control>
      <JourneyControls />
      <Panel as="section" className="float" id="doorCard" hidden aria-label="Entrance detail">
        <div className="doorHead">
          <div>
            <div id="doorCode">
              <Readout name="doorCode" />
            </div>
            <h2 id="doorName">
              <Readout name="doorName" />
            </h2>
          </div>
          <Control id="closeDoor" className="icon" aria-label="Back to exterior">
            <X />
          </Control>
        </div>
        <div className="doorInfo">
          <span id="doorSize">
            <Readout name="doorSize" />
          </span>
          <span role="status" id="doorStatus">
            <Readout name="doorStatus" />
          </span>
        </div>
        <div className="doorButtons">
          <Control id="operateDoor" />
          <Control id="walkDoor">
            <Footprints />
            Walk here
          </Control>
        </div>
      </Panel>
      <Panel id="position" hidden aria-label="Eye position in EC-LOCAL">
        <Readout name="position" />
      </Panel>
      <Panel id="walkHint" role="status" hidden>
        Move with the pad
        <br />
        Drag to look around
      </Panel>
      <Panel id="stick" hidden aria-label="Drag to move">
        <span></span>
      </Panel>
      <ServicesControls />
      <Panel as="aside" className="float" id="memberCard" aria-label="Structural member" hidden>
        <Control className="close icon" id="closeMember" aria-label="Close member">
          <X />
        </Control>
        <div id="memberText">
          <Readout name="memberText" />
        </div>
        <Control id="memberLevel">Show supporting floor</Control>
      </Panel>
      <Panel as="aside" id="inspector" className="float" hidden aria-label="Object details">
        <Readout name="inspector" />
      </Panel>
    </>
  )
}
