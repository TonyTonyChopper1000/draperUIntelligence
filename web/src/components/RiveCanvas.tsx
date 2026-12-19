import { useRive } from '@rive-app/react-canvas'

export default function RiveCanvas({ src, stateMachine = 'State Machine 1' }: { src: string; stateMachine?: string }) {
  const { RiveComponent } = useRive({ src, stateMachines: stateMachine, autoplay: true })
  return <RiveComponent aria-hidden />
}
