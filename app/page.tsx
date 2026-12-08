import About from "@/components/home/about"
import Calendar from "@/components/home/calendar"
import CarSpecs from "@/components/home/car-specs"
import Contact from "@/components/home/contact"
import Examine from "@/components/home/examine"
import Film from "@/components/home/film"
import Members from "@/components/home/members"
import Merch from "@/components/home/merch"
import Sponsors from "@/components/home/sponsors"
import Studio from "@/components/home/studio"
import Subteams from "@/components/home/subteams"
import ToneSwitch from "@/components/home/tone"
import Stage from "@/components/scene/stage"

export default function Home() {
  return (
    <>
      {/* Dark "showroom": the studio film, then the car floating apart in zero g
          (the stage stays pinned behind the walkthrough). Everything after it is light,
          starting with the drawings; ToneSwitch flips the whole page between the two. */}
      <ToneSwitch target="dimensions" />
      <Film />
      <div className="scene-track" data-scene-track>
        <Stage />
        <Examine />
      </div>
      <CarSpecs />
      <Studio />
      <About />
      <Subteams />
      <Members />
      <Sponsors />
      <Merch />
      <Calendar />
      <Contact />
    </>
  )
}
