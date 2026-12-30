import type { PlannerBook } from "./planner-state";

const at = (hours: number, minutes = 0) => hours * 60 + minutes;

export const SAMPLE_BOOK: PlannerBook = {
  "2024-01": {
    notes: "A quiet start.\nOrder seed catalogues before the snow goes.",
    tasks: [
      {
        done: true,
        id: "jan-1",
        tag: "Studio",
        text: "Repaint the cooler room and relabel shelves.",
      },
      { done: true, id: "jan-2", tag: "Planning", text: "Set the wedding calendar for the year." },
      { id: "jan-3", text: "Book the spring growers' tour." },
    ],
  },
  "2024-01-09": { events: [{ end: at(11), id: "e-0109", start: at(10), title: "Seed order" }] },
  "2024-01-18": { events: [{ end: at(15), id: "e-0118", start: at(14), title: "Cooler repair" }] },
  "2024-02": {
    notes: "Red sells out by the 12th.\nHold back twenty stems for walk-ins.",
    tasks: [
      {
        done: true,
        due: "By Feb 9",
        id: "feb-1",
        tag: "Orders",
        text: "Confirm the garden rose standing order.",
      },
      { done: true, id: "feb-2", tag: "Staff", text: "Two extra hands for the 13th and 14th." },
      { done: true, id: "feb-3", text: "Photograph the winter arrangements." },
    ],
  },
  "2024-02-14": {
    events: [
      { end: at(12), id: "e-0214", start: at(8), title: "Counter, all hands" },
      { end: at(17), id: "e-0214b", start: at(13), title: "Deliveries, east route" },
    ],
  },
  "2024-03": {
    notes:
      "Peonies are two weeks early this year.\nLet the window follow the garden, not the calendar.",
    tasks: [
      {
        done: true,
        id: "mar-1",
        tag: "Studio",
        text: "Change the window over to spring branches.",
      },
      {
        due: "By Mar 22",
        id: "mar-2",
        tag: "Campaign",
        text: "Launch the 'Petal & Post' subscription page.",
      },
      { id: "mar-3", text: "Settle the summer wedding shortlist." },
    ],
  },
  "2024-03-06": {
    events: [{ end: at(10, 30), id: "e-0306", start: at(9), title: "Growers' call" }],
  },
  "2024-03-13": { events: [{ end: at(16), id: "e-0313", start: at(15), title: "Ribbon samples" }] },
  "2024-03-19": {
    events: [
      { end: at(10), id: "e-0319", start: at(8, 30), title: "Market run" },
      { end: at(15), id: "e-0319b", start: at(13, 30), title: "Consultation, Ode & Finch" },
    ],
    notes: "Ranunculus were better at the north stall.",
    tasks: [
      { done: true, id: "t-0319", tag: "Studio", text: "Recut and rehydrate the eucalyptus." },
      { done: true, id: "t-0319b", text: "Send the April quote to Marlow House." },
    ],
  },
  "2024-03-20": {
    events: [
      { end: at(11, 30), id: "e-0320", start: at(10), title: "Subscription Box Test Pack" },
      { end: at(13), id: "e-0320b", quiet: true, start: at(12, 20), title: "Lunch Break" },
      { end: at(16, 30), id: "e-0320c", start: at(15), title: "Kiln pick-up, bud vases" },
    ],
    notes: "The bud vases came out paler than the sample. I like them more.",
    tasks: [
      { done: true, id: "t-0320", tag: "Operations", text: "Label the test boxes one to six." },
      { done: true, id: "t-0320b", text: "Call the kiln about Friday." },
      { id: "t-0320c", tag: "Design", text: "Choose tissue: bone or blush." },
    ],
  },
  "2024-03-21": {
    events: [
      { end: at(10, 30), id: "e-0321", start: at(9), title: "Botanical Sourcing & Vendor Calls" },
      { end: at(12, 30), id: "e-0321b", quiet: true, start: at(11, 50), title: "Lunch Break" },
      {
        end: at(16),
        id: "e-0321c",
        start: at(14, 30),
        title: "Review Q2 Floral Arrangements Design Mockups",
      },
    ],
    label: "Spring Equinox",
    notes:
      "Remember to ask Ines about the new ceramic vases...\nThe matte finish works beautifully with the soft pinks.",
    tasks: [
      {
        done: true,
        id: "t-0321",
        tag: "Design",
        text: "Finalize color palette for the 'Petal & Post' landing page campaign.",
      },
      {
        due: "Due 2:00 PM",
        id: "t-0321b",
        tag: "Operations",
        text: "Update inventory counts for Peonies and Ranunculus arrivals.",
      },
      { id: "t-0321c", text: "Draft copy for the bespoke wedding bouquet brochure." },
    ],
  },
  "2024-03-22": {
    events: [
      { end: at(9, 30), id: "e-0322", start: at(8, 30), title: "Peony delivery, back door" },
      { end: at(12), id: "e-0322b", start: at(10), title: "Brochure Shoot with Teo" },
      { end: at(13, 10), id: "e-0322c", quiet: true, start: at(12, 30), title: "Lunch Break" },
      { end: at(17), id: "e-0322d", start: at(16), title: "Subscription Page Goes Live" },
    ],
    label: "Launch Day",
    notes: "North light until eleven.\nShoot the coral stems first, they open fastest.",
    tasks: [
      {
        due: "Due 9:30 AM",
        id: "t-0322",
        tag: "Studio",
        text: "Condition the peonies and hold ten for the shoot.",
      },
      { id: "t-0322b", tag: "Campaign", text: "Schedule the launch note for four o'clock." },
      { id: "t-0322c", text: "Order more kraft sleeves." },
    ],
  },
  "2024-03-23": {
    events: [
      { end: at(14), id: "e-0323", start: at(9), title: "Shop floor" },
      {
        end: at(16, 30),
        id: "e-0323b",
        start: at(15),
        title: "Tasting & tablescape, Wren wedding",
      },
    ],
    notes: "Bring the paler vases. All twelve.",
    tasks: [
      { id: "t-0323", tag: "Weddings", text: "Pack linen swatches and two candle heights." },
      { id: "t-0323b", text: "Water the window boxes." },
    ],
  },
  "2024-03-27": { events: [{ end: at(12), id: "e-0327", start: at(11), title: "Ceramics visit" }] },
  "2024-04": {
    notes: "Tulips, then lilac, then everything at once.\nKeep Mondays empty.",
    tasks: [
      {
        due: "By Apr 5",
        id: "apr-1",
        tag: "Weddings",
        text: "Final counts for the Wren and Alder weddings.",
      },
      { id: "apr-2", tag: "Studio", text: "Plant out the cutting bed behind the shop." },
      { id: "apr-3", text: "Interview for the Saturday position." },
    ],
  },
  "2024-04-06": { events: [{ end: at(17), id: "e-0406", start: at(9), title: "Wren wedding" }] },
  "2024-04-16": { events: [{ end: at(11), id: "e-0416", start: at(10), title: "Lilac order" }] },
  "2024-05": {
    notes: "The twelfth is a Sunday. Open early, close when the buckets are empty.",
    tasks: [
      {
        due: "By May 3",
        id: "may-1",
        tag: "Orders",
        text: "Double the peony order for Mother's Day week.",
      },
      { id: "may-2", tag: "Campaign", text: "Photograph the summer subscription boxes." },
      { id: "may-3", text: "Plan the June closure." },
    ],
  },
  "2024-05-12": { events: [{ end: at(15), id: "e-0512", start: at(8), title: "Mother's Day" }] },
  "2024-05-25": { events: [{ end: at(18), id: "e-0525", start: at(10), title: "Alder wedding" }] },
};
