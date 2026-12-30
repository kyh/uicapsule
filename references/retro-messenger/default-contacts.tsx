import { DisplayPicture } from "./display-pictures";
import type { EmoticonCode } from "./emoticons";
import type { Contact, Presence } from "./messenger-state";

export const DEFAULT_CONTACTS: readonly Contact[] = [
  {
    color: "#800080",
    excuse: "sry my brother is on the computer",
    font: "comic",
    history: [
      { from: "them", text: "hey did u finish the math homework??? 0_o" },
      { from: "me", text: "no way lol i was at the skatepark" },
      { from: "them", text: "omg u are so bad lol :P" },
    ],
    id: "dark-angel",
    name: "xX_DarkAngel_Xx",
    note: "listening to: Paper Lanterns - Attic Song",
    picture: <DisplayPicture name="sunlit" />,
    replies: [
      "lol whatever :P",
      "omg no way :O",
      "ur so random",
      "haha did u see my new away msg??",
      "g2g in 5 my mom needs the phone :(",
      "k <3",
    ],
    status: "online",
  },
  {
    color: "#1f4e9e",
    excuse: "eating dinner, try later",
    id: "tom",
    name: "Tom",
    note: "brb dinner",
    picture: <DisplayPicture name="goldfish" />,
    replies: [
      "auto-reply: brb dinner",
      "ok back. it was spaghetti (H)",
      "u want to trade cards tmrw?",
    ],
    status: "away",
  },
  {
    id: "cool-guy",
    name: "CoolGuy2000",
    picture: <DisplayPicture name="sunny" />,
    status: "offline",
  },
  {
    id: "starlight",
    name: "~*Starlight*~",
    picture: <DisplayPicture name="starry" />,
    status: "offline",
  },
  {
    id: "mike",
    name: "Mike",
    picture: <DisplayPicture name="guitar" />,
    status: "offline",
  },
];

export interface DemoLine {
  /** Typed and sent by the local user. */
  say: string;
  /** What the contact answers. */
  reply: string;
  /** The contact shakes the window after answering. */
  nudge?: boolean;
  /** Animated emoticon the contact sends after answering. */
  wink?: EmoticonCode;
  /** Status the local user switches to after sending. */
  status?: Presence;
}

export const DEFAULT_DEMO: readonly DemoLine[] = [
  {
    nudge: true,
    reply: "lol mr peters is gonna freak :O",
    say: "im gonna do it in homeroom tomorrow :P",
  },
  { reply: "hehe made u look :D", say: "omg my whole screen shook" },
  { reply: "k hurry up", say: "brb mom needs the phone", status: "phone" },
  {
    reply: "only if u teach me to ollie ;)",
    say: "back. skatepark on sat??",
    status: "online",
    wink: "<3",
  },
];
