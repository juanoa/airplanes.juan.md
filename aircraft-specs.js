// Length in metres, typical seats, advertised range in kilometres, and service debut.
// See the Aircraft specifications section in README.md for sources.
export const aircraftSpecs = new Map([
  ["Airbus A319", { length: 33.8, seats: "110–140", range: 6850, debut: 1996 }],
  ["Airbus A320", { length: 37.6, seats: "140–170", range: 6200, debut: 1988 }],
  ["Airbus A320neo", { length: 37.6, seats: "150–180", range: 6390, debut: 2016 }],
  ["Airbus A321", { length: 44.5, seats: "170–210", range: 5950, debut: 1994 }],
  ["Airbus A321neo", { length: 44.5, seats: "180–220", range: 7400, debut: 2017 }],
  ["Airbus A330-900neo", { length: 63.7, seats: "260–300", range: 13334, debut: 2018 }],
  ["Airbus A350-900", { length: 66.8, seats: "300–350", range: 15740, debut: 2015 }],
  ["Boeing 737-800", { length: 39.5, seats: "160–180", range: 5190, debut: 1998 }],
  ["Boeing 787-9", { length: 62.8, seats: "250–325", range: 15370, debut: 2014 }],
  ["Bombardier CRJ1000", { length: 39.1, seats: "100", range: 3056, debut: 2010 }],
  ["Embraer RJ145", { length: 29.9, seats: "50", range: 2224, debut: 1996 }],
]);
