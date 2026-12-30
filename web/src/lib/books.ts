// The book chooser's cards. Only the open book's data is loaded, so the counts are written here;
// diksha.check.ts compares them with the data files.
export const BOOK_CARDS = [
  { id: "vach", name: "વચનામૃત", topics: 65, of: "વિષય", count: 1635, unit: "અમૃત બિંદુ" },
  { id: "sv", name: "સ્વામીની વાતો", topics: 83, of: "વિષય", count: 2447, unit: "વાતો" },
  { id: "yg", name: "યોગી ગીતા", topics: 6, of: "વિભાગ", count: 123, unit: "કાર્ડ" },
  { id: "sd", name: "સત્સંગ દીક્ષા", topics: 39, of: "વિષય", count: 315, unit: "શ્લોક" },
  { id: "bv", name: "બ્રહ્મવિદ્યાનો પાઠ", topics: 11, of: "વર્ષ", count: 315, unit: "પાઠ" },
] as const
