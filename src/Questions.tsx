import { Answers } from "./lib/model";
import { Sex } from "./lib/tests";

type Opt<T> = [T, string][];

function Choice<T extends string | boolean>({ label, value, options, onPick }: { label: string; value: T | undefined; options: Opt<T>; onPick: (v: T) => void }) {
  return (
    <fieldset className="q">
      <legend>{label}</legend>
      <div className="opts">
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" className={`opt ${value === v ? "on" : ""}`} aria-pressed={value === v} onClick={() => onPick(v)}>{text}</button>
        ))}
      </div>
    </fieldset>
  );
}

function Multi({ label, value = [], options, onPick }: { label: string; value?: string[]; options: Opt<string>; onPick: (v: string[]) => void }) {
  const toggle = (v: string) => onPick(value.includes(v) ? value.filter((x) => x !== v) : [...value.filter((x) => x !== "none"), v]);
  return (
    <fieldset className="q">
      <legend>{label}</legend>
      <div className="opts">
        {options.map(([v, text]) => (
          <button key={v} type="button" className={`opt ${value.includes(v) ? "on" : ""}`} aria-pressed={value.includes(v)}
            onClick={() => (v === "none" ? onPick(["none"]) : toggle(v))}>{text}</button>
        ))}
      </div>
    </fieldset>
  );
}

const yesNo: Opt<boolean> = [[true, "Yes"], [false, "No"]];

export function Questions({ sex, asked, answers: a, onChange }: { sex: Sex; asked: Set<string>; answers: Answers; onChange: (a: Answers) => void }) {
  const set = <K extends keyof Answers>(k: K) => (v: Answers[K]) => onChange({ ...a, [k]: v });
  return (
    <div className="questions-form card">
      <Choice label="What do you eat?" value={a.diet} onPick={set("diet")}
        options={[["veg", "Vegetarian (with dairy)"], ["vegan", "Vegan (no dairy)"], ["egg", "Vegetarian + eggs"], ["nonveg", "Non-vegetarian"]]} />
      {asked.has("dairy") && <Choice label="Milk, curd or paneer in a day" value={a.dairy} onPick={set("dairy")} options={[["none", "None"], ["one", "1 serving"], ["two+", "2 or more"]]} />}
      {asked.has("greensPulses") && <Choice label="Dal, beans or leafy greens" value={a.greensPulses} onPick={set("greensPulses")} options={[["rarely", "Rarely"], ["weekly", "A few times a week"], ["daily", "Every day"]]} />}
      {asked.has("teaWithMeals") && <Choice label="Do you drink tea or coffee with meals or right after?" value={a.teaWithMeals} onPick={set("teaWithMeals")} options={yesNo} />}
      {asked.has("vitCWithMeals") && <Choice label="Lemon, amla, guava, orange or tomato with meals" value={a.vitCWithMeals} onPick={set("vitCWithMeals")} options={[["rarely", "Rarely"], ["sometimes", "Sometimes"], ["often", "Most meals"]]} />}
      {asked.has("sun") && <Choice label="Time in direct sunlight on most days" value={a.sun} onPick={set("sun")} options={[["under15", "Under 15 min"], ["15to30", "15–30 min"], ["over30", "Over 30 min"]]} />}
      {asked.has("sweets") && <Choice label="Sweets or sugary drinks" value={a.sweets} onPick={set("sweets")} options={[["rarely", "Rarely"], ["daily", "Once a day"], ["several", "Several times a day"]]} />}
      {asked.has("friedFood") && <Choice label="Fried or outside food" value={a.friedFood} onPick={set("friedFood")} options={[["rarely", "Rarely"], ["weekly", "A few times a week"], ["daily", "Daily"]]} />}
      {asked.has("exercise") && <Choice label="Exercise (30 min walk or more)" value={a.exercise} onPick={set("exercise")} options={[["none", "Hardly ever"], ["some", "1–3 days a week"], ["regular", "4+ days a week"]]} />}
      {asked.has("alcohol") && <Choice label="Do you drink alcohol?" value={a.alcohol} onPick={set("alcohol")} options={yesNo} />}
      {sex === "female" && asked.has("heavyPeriods") && <Choice label="Are your periods heavy or long?" value={a.heavyPeriods} onPick={set("heavyPeriods")} options={yesNo} />}
      {sex === "female" && asked.has("pregnant") && <Choice label="Are you pregnant?" value={a.pregnant} onPick={set("pregnant")} options={yesNo} />}
      <Multi label="Supplements you take now" value={a.supplements} onPick={set("supplements")}
        options={[["none", "None"], ["iron", "Iron"], ["b12", "Vitamin B12"], ["vitd", "Vitamin D"], ["multi", "Multivitamin"]]} />
      <Multi label="Do you have any of these?" value={a.symptoms} onPick={set("symptoms")}
        options={[["none", "None"], ["tired", "Tiredness"], ["breath", "Breathless on stairs"], ["hair", "Hair fall"], ["tingling", "Tingling or numbness"], ["pain", "Bone or muscle pain"]]} />
    </div>
  );
}
