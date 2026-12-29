// Pure rules. No network, no DOM. Calorie figures are estimates.
(function (g) {
  const ALLERGENS = ['dairy','egg','gluten','peanut','tree nuts','fish','shellfish','soy','sesame'];
  // name, slot, approx kcal, allergens, diet: 'vegan' | 'veg' | 'meat'
  const M = (name, slot, kcal, al, diet, how) => ({name, slot, kcal, al, diet, how});
  const MEALS = [
    M('Oats with banana and cinnamon (certified gluten-free oats if needed)','breakfast',350,['gluten'],'vegan','50g oats cooked in water, 1 banana'),
    M('Greek yoghurt, berries and chia','breakfast',300,['dairy'],'veg','200g plain yoghurt, 1 cup berries, 1 tbsp chia'),
    M('Veg omelette','breakfast',320,['egg'],'veg','2 eggs, tomato, onion, spinach, 1 tsp oil'),
    M('Sweet potato and black bean hash','breakfast',360,[],'vegan','150g sweet potato, 100g beans, peppers'),
    M('Foul medames with tomato and cucumber','breakfast',340,[],'vegan','200g fava beans, lemon, 2 tsp olive oil'),
    M('Peanut butter banana rice cakes','breakfast',320,['peanut'],'vegan','2 rice cakes, 1 tbsp peanut butter, 1 banana'),
    M('Grilled chicken salad bowl','lunch',450,[],'meat','120g chicken, salad, 1/2 cup cooked rice, lemon'),
    M('Lentil soup and side salad','lunch',400,[],'vegan','1.5 cups lentil soup made with water-based stock, salad'),
    M('Tuna and bean salad','lunch',420,['fish'],'meat','1 tin tuna in water, 100g beans, vegetables'),
    M('Chickpea tabbouleh-style quinoa bowl','lunch',450,[],'vegan','1/2 cup quinoa, 100g chickpeas, herbs, 2 tsp oil'),
    M('Chicken wholewheat wrap','lunch',460,['gluten'],'meat','1 wrap, 100g chicken, salad'),
    M('Tofu vegetable stir-fry with rice','lunch',450,['soy'],'vegan','120g tofu, vegetables, 1/2 cup rice, 1 tbsp soy sauce (contains wheat unless gluten-free)',),
    M('Grilled fish, roast vegetables, potato','dinner',480,['fish'],'meat','150g white fish, 150g potato, vegetables'),
    M('Lean beef and vegetable potjie','dinner',500,[],'meat','120g lean beef, carrots, beans, 100g potato'),
    M('Chicken tikka with cauliflower and rice','dinner',500,['dairy'],'meat','130g chicken, yoghurt marinade, 1/2 cup rice'),
    M('Chakalaka beans with pap','dinner',450,[],'vegan','1 cup chakalaka with beans, 1/2 cup pap'),
    M('Vegetable and chickpea curry','dinner',470,[],'vegan','150g chickpeas, vegetables, 1/2 cup rice'),
    M('Prawn and courgette sauté','dinner',420,['shellfish'],'meat','150g prawns, courgette, 1/2 cup rice'),
    M('Apple and a handful of almonds','snack',200,['tree nuts'],'vegan','1 apple, 20g almonds'),
    M('Fruit bowl','snack',130,[],'vegan','1.5 cups fresh fruit'),
    M('Carrot sticks with hummus','snack',160,['sesame'],'vegan','3 tbsp hummus, carrots'),
    M('Boiled egg and cucumber','snack',100,['egg'],'veg','1 egg, cucumber'),
    M('Roasted chickpeas','snack',150,[],'vegan','40g roasted chickpeas'),
  ];
  // Gluten-containing items added by the recipe text are flagged too.
  MEALS.find(m => m.name.startsWith('Tofu')).al.push('gluten');

  const bmi = (kg, cm) => kg / Math.pow(cm / 100, 2);

  function assess(p) {
    const n = ['age','height','weight','goal'].map(k => Number(p[k]));
    const [age, height, weight, goal] = n;
    if (n.some(x => !Number.isFinite(x)) || height < 120 || height > 230 || weight < 35 || weight > 300 || goal < 35 || goal > 300 || age > 100)
      return {status:'invalid', reason:'Check age, height (cm), weight and goal (kg).'};
    if (age < 18) return {status:'blocked', reason:'This app is for adults (18+) only.'};
    if (p.medical) return {status:'nodiet', reason:'Because of what you ticked, please get a meal plan from your doctor or a dietitian. Activity and sleep tips are general only.'};
    if (bmi(weight, height) < 18.5 || bmi(goal, height) < 18.5)
      return {status:'nodiet', reason:'Your weight or goal is below the healthy range, so no weight-loss plan is shown. Please speak to a doctor.'};
    const bmr = 10*weight + 6.25*height - 5*age + (p.sex === 'male' ? 5 : -161);
    const tdee = bmr * 1.35;
    const floor = p.sex === 'male' ? 1500 : 1200;
    const losing = goal < weight;
    if (tdee <= floor) return {status:'nodiet', reason:'Your estimated needs are too low for a safe automatic plan. Please see a dietitian.'};
    const target = Math.max(floor, Math.round(losing ? tdee - Math.min(500, tdee*0.2) : tdee));
    return {status:'ok', target, losing};
  }

  function allowed(m, p) {
    if ((p.allergies || []).some(a => m.al.includes(a))) return false;
    if (p.diet === 'vegan') return m.diet === 'vegan';
    if (p.diet === 'vegetarian') return m.diet !== 'meat';
    return true;
  }

  function mealPlan(p) {
    const a = assess(p);
    if (a.status !== 'ok') return null;
    const slots = ['breakfast','lunch','dinner','snack'];
    const pool = Object.fromEntries(slots.map(s => [s, MEALS.filter(m => m.slot === s && allowed(m, p))]));
    if (slots.some(s => !pool[s].length)) return null;
    const at = (m, label, time) => ({...m, slot: label, time});
    const days = Array.from({length:7}, (_, d) => {
      const pick = (s, x = 0) => pool[s][(d + x) % pool[s].length];
      const main = ['breakfast','lunch','dinner'].map((s, i) => pick(s, i));
      // One main meal each; extra energy comes from up to 3 different snacks.
      const snacks = [];
      const sum = () => main.concat(snacks).reduce((t, m) => t + m.kcal, 0);
      const max = Math.min(3, pool.snack.length);
      while (snacks.length < 1 || (snacks.length < max && sum() * 1.35 < a.target)) snacks.push(pick('snack', snacks.length));
      const meals = [at(main[0],'Breakfast','07:00')];
      if (snacks[1]) meals.push(at(snacks[1],'Morning snack','10:00'));
      meals.push(at(main[1],'Lunch','13:00'), at(snacks[0],'Afternoon snack','16:00'), at(main[2],'Dinner','19:00'));
      if (snacks[2]) meals.push(at(snacks[2],'Evening snack','21:00'));
      const portion = Math.round(Math.min(1.8, Math.max(0.75, a.target / sum()))*20)/20;
      return {meals, portion, total: Math.round(sum()*portion/10)*10};
    });
    return days.some(d => d.total < a.target - 150) ? null : days;
  }

  const avg = (days, k, zeroOk = k === 'activeMin') => {
    const v = days.map(d => d[k]).filter(x => typeof x === 'number' && Number.isFinite(x) && (x > 0 || (zeroOk && x === 0)));
    return v.length ? v.reduce((a,b) => a+b, 0) / v.length : null;
  };

  // days: [{date, steps, sleepH, restHR, activeMin, weight}] oldest first
  function suggestions(days, p) {
    const last = days.slice(-7), prev = days.slice(-14, -7), out = [];
    const add = (priority, title, why) => out.push({priority, title, why, id: title.replace(/[\d,]+/g, '#')});
    const a = p ? assess(p) : {status:'invalid'};
    const hr = avg(last,'restHR'), hr0 = avg(prev,'restHR');
    if (hr && hr0 && hr - hr0 >= 5) add(1,'Take an easy day','Resting heart rate is up ' + Math.round(hr-hr0) + ' bpm on last week. If it stays up or you feel unwell, see a doctor.');
    const sl = avg(last,'sleepH');
    if (sl && sl < 7) add(2,'Get to bed 30 minutes earlier','You averaged ' + sl.toFixed(1) + ' h sleep. Adults generally need 7 or more.');
    const w = avg(last,'weight'), w0 = avg(prev,'weight');
    if (w && w0 && (w0 - w)/w0 > 0.01) add(1,'Do not cut food further','Weight is falling faster than 1% a week. Speak to a doctor, especially if this is unplanned.');
    const st = avg(last,'steps');
    if (!(p && p.medical) && st && st < 10000) add(3,'Walk ' + (Math.min(10000, Math.round((st+1000)/500)*500)).toLocaleString('en-US') + ' steps today','Your 7-day average is ' + Math.round(st).toLocaleString('en-US') + '.');
    const am = avg(last,'activeMin');
    if (!(p && p.medical) && am !== null && am*7 < 150) add(3,'Add a 20-minute brisk walk','You are at about ' + Math.round(am*7) + ' active minutes a week; the general adult guide is 150.');
    if (a.status === 'ok') add(4,'Follow today\u2019s meal plan','Daily estimate: about ' + a.target + ' kcal.');
    if (p && p.medical) { add(6,'Ask your doctor what activity is right for you','Please agree targets with them first.'); add(7,'Keep a regular bedtime','A steady routine supports sleep.'); }
    add(5,'Drink water with each meal','An easy habit to track.');
    if (!(p && p.medical)) add(6,'Do 10 minutes of strength moves','Squats to a chair, wall push-ups and bridges. Stop if anything hurts.');
    return out.sort((x,y) => x.priority - y.priority).slice(0,3);
  }

  const api = {ALLERGENS, MEALS, assess, mealPlan, suggestions, avg, allowed};
  if (typeof module !== 'undefined') module.exports = api; else g.Coach = api;
})(this);
