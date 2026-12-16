export type Place = {
  id: string
  name: string
  category: string
  icon: string
  x: number
  z: number
  pinHeight: number
  distance: number
  angle: number
  detail: string
}

export const places: Place[] = [
  {
    id: 'city',
    name: 'Słodowiec City',
    category: 'Residential complex',
    icon: 'city',
    x: -125,
    z: 216,
    pinHeight: 37,
    distance: 330,
    angle: -2.72,
    detail:
      'The long apartment complex along Stefana Żeromskiego forms the southern edge of the Serek. Its two mapped sections rise to eleven storeys.',
  },
  {
    id: 'marymoncka',
    name: 'Marymoncka 6',
    category: 'Residential buildings',
    icon: 'block',
    x: 8,
    z: 49,
    pinHeight: 23,
    distance: 235,
    angle: -1.65,
    detail:
      'A six-storey residential block beside Marymoncka, across the tram corridor from the open triangle and a short walk from Dolinka Marymoncka.',
  },
  {
    id: 'metro',
    name: 'Metro Słodowiec',
    category: 'M1 station entrance',
    icon: 'train',
    x: -202.285,
    z: 66.38,
    pinHeight: 6.1,
    distance: 56,
    angle: 0.61,
    detail:
      'Two low pavilions stand at opposite ends of the station. The southern square faces the recessed sliding doors and the blue Słodowiec sign. Enter GTA walk to approach on foot.',
  },
  {
    id: 'dolinka',
    name: 'Dolinka Marymoncka',
    category: 'Valley park',
    icon: 'tree',
    x: -23,
    z: -69,
    pinHeight: 13,
    distance: 330,
    angle: 0.44,
    detail:
      'Follow the paths through the green hollow east of Marymoncka. The measured terrain reveals the change in elevation beneath the tree canopy.',
  },
  {
    id: 'kellera',
    name: 'Park Stawy Kellera',
    category: 'Ponds & parkland',
    icon: 'water',
    x: 259,
    z: -65,
    pinHeight: 14,
    distance: 335,
    angle: 0.58,
    detail:
      'Two ponds and a small wooded island sit among the paths of this park. Switch to the overhead view to trace their shorelines.',
  },
]
export const geo = (x: number, z: number) => [52.277 - z / 111270, 20.964 + x / 68260] as const
