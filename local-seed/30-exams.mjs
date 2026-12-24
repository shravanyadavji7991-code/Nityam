/*
 * 30 — TO-DO, EXAMS, PROGRESS for pupil Aarav Sharma (8-A) and his classmates.
 *
 * Own collections (wiped at the start, so this is re-runnable):
 *   Assignment, AssignmentSubmission, SchoolPost, Todo, Exam, Paper, AnswerSheet, ResultActivity,
 *   Test, TestQuestion, Question, TestAttempt, TestBookmark, PracticeQuestion, ActivityPoint, DueExtension
 *
 * What it builds (dates relative to today, IST):
 *   - 9 course assignments (overdue / due today / upcoming / submitted / graded) + 5 homework posts,
 *     2 notes, 1 date sheet post and 4 sample papers
 *   - 6 personal to-dos (5 open, 1 done)
 *   - Periodic Test 2 date sheet (6 papers from ~5 days out)
 *   - Unit Test 1 (5 subjects) and Half Yearly (6 subjects), released, with per-question marked
 *     answer sheets for all 4 pupils (class averages, ranks and badges work)
 *   - 5 online tests: open now (KaTeX maths), attempted with result, upcoming, missed, practice set
 *   - practice bank (Maths, Science, English, Social Science), points ledger for streaks/badges
 */
import mongoose from 'mongoose';
import { connect, loadIds, MEDIA, wipe, isMain } from './_db.mjs';
import { User } from '../nityam-backend/src/models/User.js';
import { Assignment } from '../nityam-backend/src/models/Assignment.js';
import { AssignmentSubmission } from '../nityam-backend/src/models/AssignmentSubmission.js';
import { SchoolPost } from '../nityam-backend/src/models/SchoolPost.js';
import { Todo } from '../nityam-backend/src/models/Todo.js';
import { Exam } from '../nityam-backend/src/models/Exam.js';
import { Paper } from '../nityam-backend/src/models/Paper.js';
import { AnswerSheet } from '../nityam-backend/src/models/AnswerSheet.js';
import { ResultActivity } from '../nityam-backend/src/models/ResultActivity.js';
import { Test } from '../nityam-backend/src/models/Test.js';
import { TestQuestion } from '../nityam-backend/src/models/TestQuestion.js';
import { Question } from '../nityam-backend/src/models/Question.js';
import { TestAttempt } from '../nityam-backend/src/models/TestAttempt.js';
import { TestBookmark } from '../nityam-backend/src/models/TestBookmark.js';
import { PracticeQuestion } from '../nityam-backend/src/models/PracticeQuestion.js';
import { ActivityPoint } from '../nityam-backend/src/models/ActivityPoint.js';
import { DueExtension } from '../nityam-backend/src/models/DueExtension.js';
import { ContentItem } from '../nityam-backend/src/models/ContentItem.js';

/* ---------- dates in the school's day (IST) ---------- */
const IST = 330 * 60000;
const istYmd = (days = 0) => new Date(Date.now() + days * 86400000 + IST).toISOString().slice(0, 10);
const istAt = (days, h = 9, m = 0) => new Date(`${istYmd(days)}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`);
const isSunday = (days) => new Date(`${istYmd(days)}T12:00:00Z`).getUTCDay() === 0;
/** `n` school days (no Sundays) starting at `days` from today, as day offsets. */
function schoolDays(from, n) {
  const out = [];
  for (let d = from; out.length < n; d += 1) if (!isSunday(d)) out.push(d);
  return out;
}

/* Deterministic randomness, so a re-run gives the same marks. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Set timestamps the model would otherwise stamp as "now". */
async function backdate(Model, id, createdAt, updatedAt = createdAt) {
  await Model.collection.updateOne({ _id: id }, { $set: { createdAt, updatedAt } });
}

const SUBJECT_NAME = { math: 'Mathematics', sci: 'Science', eng: 'English', hin: 'Hindi', sst: 'Social Science', comp: 'Computer', ai: 'Artificial Intelligence' };
/* The subjects a class 8 written exam has (as the school lists them): Computer is assessed internally. */
const EXAM_KEYS = ['math', 'sci', 'eng', 'hin', 'sst', 'ai'];

/* ================================================================================================
 * PAPER QUESTION BANKS (written exams). mcq: [body, options[4], correctIndex, chapter, topic]
 * written: [body, modelAnswer, chapter, topic]
 * ============================================================================================== */
const UT1 = {
  math: {
    mcq: [
      ['The additive inverse of $-\\frac{7}{19}$ is:', ['$-\\frac{7}{19}$', '$\\frac{7}{19}$', '$\\frac{19}{7}$', '$-\\frac{19}{7}$'], 1, 'Rational Numbers', 'Additive inverse'],
      ['Which of these is the multiplicative identity for rational numbers?', ['0', '1', '-1', '$\\frac{1}{2}$'], 1, 'Rational Numbers', 'Properties'],
      ['The solution of $2x + 3 = 11$ is:', ['$x = 3$', '$x = 4$', '$x = 7$', '$x = 5$'], 1, 'Linear Equations in One Variable', 'Solving equations'],
    ],
    written: [
      ['Find three rational numbers between $\\frac{1}{4}$ and $\\frac{1}{2}$.', 'Write both with denominator 16: 4/16 and 8/16. Three numbers between them are 5/16, 6/16 = 3/8 and 7/16.', 'Rational Numbers', 'Rational numbers between two numbers'],
      ['Solve: $\\frac{x}{2} - \\frac{1}{5} = \\frac{x}{3} + \\frac{1}{4}$.', 'Multiply by 60: 30x - 12 = 20x + 15, so 10x = 27 and x = 27/10.', 'Linear Equations in One Variable', 'Equations with fractions'],
      ['The ages of Hari and Harry are in the ratio 5 : 7. Four years from now the ratio of their ages will be 3 : 4. Find their present ages.', 'Let ages be 5x and 7x. (5x + 4)/(7x + 4) = 3/4 gives 20x + 16 = 21x + 12, so x = 4. Hari is 20 years and Harry is 28 years old.', 'Linear Equations in One Variable', 'Word problems'],
    ],
  },
  sci: {
    mcq: [
      ['Which of these is a kharif crop?', ['Wheat', 'Gram', 'Paddy', 'Mustard'], 2, 'Crop Production and Management', 'Types of crops'],
      ['Yeast is used in the production of:', ['Sugar', 'Alcohol', 'Hydrochloric acid', 'Oxygen'], 1, 'Microorganisms: Friend and Foe', 'Commercial use'],
      ['Which microorganism causes malaria?', ['Bacteria', 'Virus', 'Protozoa', 'Fungus'], 2, 'Microorganisms: Friend and Foe', 'Diseases'],
    ],
    written: [
      ['Why is it necessary to add manure and fertilisers to the soil?', 'Crops take nutrients from the soil, so it becomes poorer. Manure and fertilisers replenish nutrients like nitrogen, phosphorus and potassium so the next crop grows well.', 'Crop Production and Management', 'Adding manure'],
      ['What is pasteurisation? Who discovered it?', 'Milk is heated to about 70°C for 15–30 seconds and then suddenly chilled and stored, which stops the growth of microbes. It was discovered by Louis Pasteur.', 'Microorganisms: Friend and Foe', 'Food preservation'],
      ['Describe the steps of crop production from preparing the soil to harvesting.', 'Preparation of soil (ploughing, levelling), sowing good seeds, adding manure and fertilisers, irrigation, protection from weeds, harvesting and storage.', 'Crop Production and Management', 'Agricultural practices'],
    ],
  },
  eng: {
    mcq: [
      ['In "The Best Christmas Present in the World", where did the narrator find the letter?', ['In a book', 'In a roll-top desk', 'In a drawer at home', 'In the attic'], 1, 'The Best Christmas Present in the World', 'Comprehension'],
      ['Choose the correct form: "She ___ to school every day."', ['go', 'goes', 'going', 'gone'], 1, 'Grammar', 'Subject-verb agreement'],
      ['The antonym of "ancient" is:', ['old', 'modern', 'historic', 'antique'], 1, 'Vocabulary', 'Antonyms'],
    ],
    written: [
      ['Why did Jim Macpherson write the letter to his wife Connie?', 'He wrote about the Christmas truce of 1914, when the British and German soldiers stopped fighting, met in no man\'s land and played football together.', 'The Best Christmas Present in the World', 'Comprehension'],
      ['Write a short paragraph on "My Favourite Season" in about 60 words.', 'Winter is my favourite season. The mornings are misty and cool, we wear warm clothes and enjoy hot food. Festivals like Christmas and Lohri bring families together.', 'Writing', 'Paragraph writing'],
      ['Write a letter to the editor of a newspaper about the problem of stray dogs in your locality.', 'Formal letter with sender\'s address, date, editor\'s address, subject, salutation, body describing the problem and suggestions, and a formal closing.', 'Writing', 'Letter to the editor'],
    ],
  },
  hin: {
    mcq: [
      ['"Dhwani" kavita ke kavi kaun hain?', ['Suryakant Tripathi Nirala', 'Harivansh Rai Bachchan', 'Mahadevi Verma', 'Ramdhari Singh Dinkar'], 0, 'Dhwani', 'Poet'],
      ['"Pustak" ka bahuvachan kya hai?', ['Pustake', 'Pustakon', 'Pustaken', 'Pustakein'], 3, 'Vyakaran', 'Vachan'],
      ['"Lakh ki chudiyan" paath mein Badlu kya banata tha?', ['Mitti ke bartan', 'Lakh ki chudiyan', 'Kapde', 'Khilone'], 1, 'Lakh ki Chudiyan', 'Comprehension'],
    ],
    written: [
      ['"Dhwani" kavita mein kavi kya sandesh dete hain?', 'Kavi kehte hain ki abhi unka ant nahin hoga; ve apne jeevan se sab ko naya utsah aur jagriti denge.', 'Dhwani', 'Kavita ka bhav'],
      ['Badlu ko "Badlu Mama" kyon kaha jata tha?', 'Lekhak ke gaon ke sabhi bachche use mama kehte the kyunki vah sab ke liye chudiyan banata tha aur bachchon se pyaar karta tha.', 'Lakh ki Chudiyan', 'Comprehension'],
      ['"Mera Priya Tyohar" par 80 shabdon mein anuchhed likhiye.', 'Diwali mera priya tyohar hai. Ghar saaf karte hain, diye jalate hain, mithaiyan baante hain aur Lakshmi puja karte hain.', 'Rachna', 'Anuchhed lekhan'],
    ],
  },
  sst: {
    mcq: [
      ['Which of these is a renewable resource?', ['Coal', 'Petroleum', 'Solar energy', 'Natural gas'], 2, 'Resources', 'Types of resources'],
      ['The East India Company was given the Diwani of Bengal in:', ['1757', '1764', '1765', '1857'], 2, 'How, When and Where', 'Company rule'],
      ['Which soil is best suited for growing cotton?', ['Alluvial', 'Black', 'Laterite', 'Red'], 1, 'Land, Soil, Water', 'Soil types'],
    ],
    written: [
      ['What is sustainable development?', 'Using resources carefully so that our needs are met and enough is left for future generations.', 'Resources', 'Conservation'],
      ['Why did the British preserve official documents?', 'They believed writing was important; files and documents were kept in archives so that decisions could be studied and debated later.', 'How, When and Where', 'Sources'],
      ['Describe any four methods of soil conservation.', 'Mulching, contour barriers, terrace farming, shelter belts, rock dams and intercropping protect the top soil from erosion.', 'Land, Soil, Water', 'Soil conservation'],
    ],
  },
};

const HY = {
  math: {
    mcq: [
      ['The square of an odd number is always:', ['even', 'odd', 'prime', 'a multiple of 4'], 1, 'Squares and Square Roots', 'Properties of squares'],
      ['$\\sqrt{1764}$ is equal to:', ['38', '42', '44', '48'], 1, 'Squares and Square Roots', 'Square roots'],
      ['The cube of $-4$ is:', ['$-64$', '$64$', '$-12$', '$16$'], 0, 'Cubes and Cube Roots', 'Cubes'],
      ['Sum of interior angles of a quadrilateral is:', ['$180^\\circ$', '$270^\\circ$', '$360^\\circ$', '$540^\\circ$'], 2, 'Understanding Quadrilaterals', 'Angle sum'],
    ],
    written: [
      ['Find the smallest number by which 2028 must be multiplied to make it a perfect square.', '2028 = 2 × 2 × 3 × 13 × 13. The factor 3 is unpaired, so multiply by 3: 6084 = 78².', 'Squares and Square Roots', 'Perfect squares'],
      ['Find the cube root of 13824 by prime factorisation.', '13824 = 2⁹ × 3³, so the cube root is 2³ × 3 = 24.', 'Cubes and Cube Roots', 'Cube roots'],
      ['How many sides does a regular polygon have if each exterior angle is $24^\\circ$?', 'Sum of exterior angles is 360°, so the number of sides = 360 ÷ 24 = 15.', 'Understanding Quadrilaterals', 'Polygons'],
      ['Solve and verify: $3(t - 3) = 5(2t + 1)$.', '3t - 9 = 10t + 5, so -7t = 14 and t = -2. Check: 3(-5) = -15 and 5(-3) = -15.', 'Linear Equations in One Variable', 'Solving equations'],
      ['Find the square root of 6400 by long division and verify by prime factorisation.', 'Long division gives 80. 6400 = 2⁸ × 5², so the square root is 2⁴ × 5 = 80.', 'Squares and Square Roots', 'Long division'],
      ['A man got a 10% increase in salary. If his new salary is ₹1,54,000, find his original salary.', 'Original × 110/100 = 1,54,000, so the original salary = ₹1,40,000.', 'Comparing Quantities', 'Percentage increase'],
    ],
  },
  sci: {
    mcq: [
      ['Which of these is a synthetic fibre?', ['Cotton', 'Wool', 'Nylon', 'Silk'], 2, 'Synthetic Fibres and Plastics', 'Types of fibres'],
      ['Which metal is stored in kerosene?', ['Iron', 'Sodium', 'Copper', 'Aluminium'], 1, 'Materials: Metals and Non-Metals', 'Reactivity'],
      ['The least polluting fuel for vehicles is:', ['Petrol', 'Diesel', 'CNG', 'Coal'], 2, 'Coal and Petroleum', 'Fuels'],
      ['The innermost zone of a candle flame is:', ['Luminous', 'Non-luminous', 'Dark', 'Blue'], 2, 'Combustion and Flame', 'Zones of a flame'],
    ],
    written: [
      ['Why are plastics called non-biodegradable? Give two harmful effects.', 'Plastics are not broken down by bacteria, so they stay in the environment for years. They choke drains and harm animals that swallow them; burning releases toxic gases.', 'Synthetic Fibres and Plastics', 'Plastics and environment'],
      ['Why is sodium stored in kerosene oil?', 'Sodium is very reactive; it catches fire when kept in the open, so it is stored in kerosene to keep it away from air and moisture.', 'Materials: Metals and Non-Metals', 'Reactivity'],
      ['What is the difference between combustion and rapid combustion?', 'Combustion is a chemical process in which a substance reacts with oxygen to give heat. Rapid combustion happens quickly and produces heat and light, e.g. gas burning on a stove.', 'Combustion and Flame', 'Types of combustion'],
      ['Explain how petroleum was formed.', 'Petroleum formed from organisms living in the sea. Their dead bodies settled at the bottom, were covered with sand and clay, and over millions of years high temperature and pressure turned them into petroleum and natural gas.', 'Coal and Petroleum', 'Formation of petroleum'],
      ['Draw and label the zones of a candle flame. Which zone is the hottest?', 'Three zones: dark innermost zone of unburnt wax vapour, luminous middle zone of partial combustion, and non-luminous outer zone of complete combustion — the outer zone is the hottest.', 'Combustion and Flame', 'Zones of a flame'],
      ['Explain the conservation of forests and wildlife with two examples of protected areas.', 'Protected areas like wildlife sanctuaries, national parks and biosphere reserves restrict activities that harm plants and animals. Examples: Satpura National Park, Pachmarhi Biosphere Reserve.', 'Conservation of Plants and Animals', 'Protected areas'],
    ],
  },
  eng: {
    mcq: [
      ['In "The Tsunami", who saved his wife?', ['Ignatius', 'Meghna', 'Tilly', 'Almas'], 0, 'The Tsunami', 'Comprehension'],
      ['"Glimpses of the Past" covers the period from:', ['1757 to 1857', '1757 to 1947', '1857 to 1947', '1600 to 1757'], 0, 'Glimpses of the Past', 'Comprehension'],
      ['Choose the reported form: He said, "I am tired."', ['He said that he is tired.', 'He said that he was tired.', 'He says he was tired.', 'He told that I am tired.'], 1, 'Grammar', 'Reported speech'],
      ['The word "trudge" means:', ['run quickly', 'walk slowly and with effort', 'jump', 'swim'], 1, 'Vocabulary', 'Word meanings'],
    ],
    written: [
      ['How did Tilly save the lives of people on the beach?', 'Tilly had learnt about tsunamis in geography class. She saw the sea frothing and bubbling, warned her parents, and they told everyone to leave the beach.', 'The Tsunami', 'Comprehension'],
      ['What was Bepin Choudhury\'s lapse of memory?', 'Chunilal tricked Bepin into believing he had forgotten a trip to Ranchi, to take revenge for not helping him earlier.', "Bepin Choudhury's Lapse of Memory", 'Comprehension'],
      ['Change into passive voice: (a) The cat killed the rat. (b) Ravi is writing a letter.', '(a) The rat was killed by the cat. (b) A letter is being written by Ravi.', 'Grammar', 'Active and passive voice'],
      ['Write a diary entry about your first day of the winter vacation.', 'Date and day, informal tone, feelings and events of the day written in first person.', 'Writing', 'Diary entry'],
      ['Write a story in about 120 words beginning: "It was a dark and stormy night…"', 'A story with a beginning, a middle and an end, a title, and a clear message.', 'Writing', 'Story writing'],
      ['Write an article on "The importance of reading books" for your school magazine.', 'Title, byline, introduction, benefits of reading with examples, conclusion with an appeal.', 'Writing', 'Article writing'],
    ],
  },
  hin: {
    mcq: [
      ['"Bus ki Yatra" ke lekhak kaun hain?', ['Harishankar Parsai', 'Premchand', 'Bhishma Sahni', 'Jainendra Kumar'], 0, 'Bus ki Yatra', 'Lekhak'],
      ['"Diwanon ki Hasti" kavita kisne likhi?', ['Bhagwaticharan Verma', 'Nirala', 'Subhadra Kumari Chauhan', 'Maithilisharan Gupt'], 0, 'Diwanon ki Hasti', 'Kavi'],
      ['"Sundar" ka vilom shabd hai:', ['Kuroop', 'Achha', 'Komal', 'Saral'], 0, 'Vyakaran', 'Vilom shabd'],
      ['"Chitthiyon ki Anoothi Duniya" kis vidha ki rachna hai?', ['Kahani', 'Nibandh', 'Kavita', 'Natak'], 1, 'Chitthiyon ki Anoothi Duniya', 'Vidha'],
    ],
    written: [
      ['Bus ki yatra mein lekhak ko kya anubhav hua?', 'Bus bahut purani aur kharab thi; raste mein baar baar ruk jati thi. Lekhak ne vyang ke saath yatra ka varnan kiya hai.', 'Bus ki Yatra', 'Comprehension'],
      ['Kavi ne apne aap ko "diwana" kyon kaha hai?', 'Kavi masti mein jeeta hai, sukh-dukh ko saman bhav se leta hai aur jahan jata hai khushi baant deta hai.', 'Diwanon ki Hasti', 'Kavita ka bhav'],
      ['Patra lekhan aaj bhi kyon zaroori hai?', 'Patra se bhavnayein gehrai se vyakt hoti hain, ve sanjokar rakhe ja sakte hain aur itihas ke dastavez bante hain.', 'Chitthiyon ki Anoothi Duniya', 'Comprehension'],
      ['Sangya ke bhed udaharan sahit likhiye.', 'Vyaktivachak (Ram), Jativachak (ladka), Bhavvachak (mithas) — teen mukhya bhed.', 'Vyakaran', 'Sangya'],
      ['Apne mitra ko janmdin ki badhai dete hue patra likhiye.', 'Anaupcharik patra: pata, tithi, sambodhan, badhai, shubhkamnayein aur samapan.', 'Rachna', 'Patra lekhan'],
      ['"Swachh Bharat Abhiyan" par nibandh likhiye.', 'Bhumika, abhiyan ka uddeshya, nagrikon ki bhoomika, labh aur upsanhar.', 'Rachna', 'Nibandh'],
    ],
  },
  sst: {
    mcq: [
      ['Which article of the Constitution abolishes untouchability?', ['Article 14', 'Article 17', 'Article 21', 'Article 32'], 1, 'The Indian Constitution', 'Fundamental rights'],
      ['The Revolt of 1857 began at:', ['Delhi', 'Meerut', 'Kanpur', 'Lucknow'], 1, 'When People Rebel', 'Revolt of 1857'],
      ['Which is a Rabi crop?', ['Rice', 'Maize', 'Wheat', 'Jute'], 2, 'Agriculture', 'Crop seasons'],
      ['The Parliament of India consists of the President, Rajya Sabha and:', ['Vidhan Sabha', 'Lok Sabha', 'Supreme Court', 'Cabinet'], 1, 'Why do we need a Parliament?', 'Parliament'],
    ],
    written: [
      ['What is secularism?', 'Secularism means the separation of religion from the State; the State does not favour or discriminate against any religion.', 'Understanding Secularism', 'Meaning'],
      ['Why did the sepoys revolt in 1857? Give two reasons.', 'Unhappy with pay and service conditions; the new cartridges were rumoured to be coated with cow and pig fat.', 'When People Rebel', 'Causes'],
      ['Differentiate between subsistence and commercial farming.', 'Subsistence farming meets the needs of the farmer\'s family with low technology; commercial farming grows crops for sale with large capital and machines.', 'Agriculture', 'Types of farming'],
      ['What are the key features of the Indian Constitution?', 'Federalism, parliamentary form of government, separation of powers, fundamental rights and secularism.', 'The Indian Constitution', 'Key features'],
      ['Describe the role of the Lok Sabha in a parliamentary democracy.', 'Selects the national government, controls and guides it through questions and debates, and makes laws including the budget.', 'Why do we need a Parliament?', 'Role of Parliament'],
      ['Explain the outcomes of the Revolt of 1857.', 'Power passed from the Company to the Crown, the army was reorganised, rulers were assured their territories would not be annexed, and local customs were to be respected.', 'When People Rebel', 'Aftermath'],
    ],
  },
  comp: {
    mcq: [
      ['Which tag creates a hyperlink in HTML?', ['<link>', '<a>', '<href>', '<url>'], 1, 'HTML', 'Links'],
      ['Which of these is an input device?', ['Monitor', 'Printer', 'Scanner', 'Speaker'], 2, 'Computer Basics', 'Devices'],
      ['In a spreadsheet, a formula always begins with:', ['#', '=', '@', '$'], 1, 'Spreadsheets', 'Formulas'],
      ['Which block in Scratch repeats instructions?', ['if', 'forever', 'say', 'when clicked'], 1, 'Scratch', 'Loops'],
    ],
    written: [
      ['What is the difference between RAM and ROM?', 'RAM is volatile, read-write working memory; ROM is non-volatile, read-only memory that stores start-up instructions.', 'Computer Basics', 'Memory'],
      ['Write the HTML to show an image named school.png with alternative text.', '<img src="school.png" alt="Our school">', 'HTML', 'Images'],
      ['What is a cell reference? Give an example.', 'The address of a cell made of its column letter and row number, e.g. B4.', 'Spreadsheets', 'Cell reference'],
      ['Explain any three safe practices while using the internet.', 'Use strong passwords, do not share personal details with strangers, and do not click unknown links or downloads.', 'Cyber Safety', 'Safe practices'],
      ['Write an HTML page with a heading, a paragraph and an ordered list of three fruits.', 'html, head, title, body; <h1>, <p>, and <ol> with three <li> items.', 'HTML', 'Lists'],
      ['Explain the use of the IF function in a spreadsheet with an example.', '=IF(B2>=33,"Pass","Fail") checks a condition and returns one of two values.', 'Spreadsheets', 'Functions'],
    ],
  },
};

/* Artificial Intelligence (CBSE skill subject, class 8). */
UT1.ai = {
  mcq: [
    ['Which of these is an example of AI?', ['A calculator', 'Face unlock on a phone', 'A ceiling fan', 'A torch'], 1, 'Introduction to Artificial Intelligence', 'AI around us'],
    ['The first stage of the AI Project Cycle is:', ['Modelling', 'Evaluation', 'Problem Scoping', 'Data Exploration'], 2, 'AI Project Cycle', 'Stages'],
    ['Which domain of AI works with images and videos?', ['Natural Language Processing', 'Computer Vision', 'Data Science', 'Robotics'], 1, 'Introduction to Artificial Intelligence', 'Domains of AI'],
  ],
  written: [
    ['What is Artificial Intelligence? Give two examples from daily life.', 'AI is the ability of a machine to think, learn and take decisions like humans. Examples: voice assistants (Alexa, Siri) and recommendations on YouTube.', 'Introduction to Artificial Intelligence', 'Definition'],
    ['Name the 4Ws of the Problem Scoping canvas.', 'Who (stakeholders), What (the problem), Where (context/situation) and Why (benefits of solving it).', 'AI Project Cycle', 'Problem scoping'],
    ['Explain the three domains of AI with one example each.', 'Data Science (price prediction), Computer Vision (self-driving cars recognising signs), Natural Language Processing (chatbots and translators).', 'Introduction to Artificial Intelligence', 'Domains of AI'],
  ],
};
HY.ai = {
  mcq: [
    ['Collecting data for an AI project is called:', ['Data Acquisition', 'Data Deletion', 'Data Printing', 'Data Typing'], 0, 'AI Project Cycle', 'Data acquisition'],
    ['A bar graph is a way of:', ['Storing data', 'Visualising data', 'Deleting data', 'Encrypting data'], 1, 'Data Literacy', 'Visualisation'],
    ['Which of these is a chatbot?', ['MS Paint', 'Google Assistant', 'Notepad', 'Calculator'], 1, 'Introduction to Artificial Intelligence', 'NLP'],
    ['Bias in AI usually comes from:', ['The colour of the screen', 'The data used to train it', 'The speed of the internet', 'The size of the keyboard'], 1, 'AI Ethics', 'Bias'],
  ],
  written: [
    ['What is the difference between data and information?', 'Data is raw facts and figures (e.g. marks of students). Information is data that has been processed to give meaning (e.g. class average).', 'Data Literacy', 'Data vs information'],
    ['Why is data exploration important before modelling?', 'It helps understand patterns, find missing or wrong values and choose the right model — usually by visualising data in graphs.', 'AI Project Cycle', 'Data exploration'],
    ['Write any two ethical concerns of AI.', 'Bias (unfair results from one-sided data) and privacy (collecting personal data without permission). Also job loss and misuse such as deepfakes.', 'AI Ethics', 'Ethics'],
    ['Draw and explain the AI Project Cycle.', 'Five stages in a cycle: Problem Scoping → Data Acquisition → Data Exploration → Modelling → Evaluation, with arrows connecting each stage.', 'AI Project Cycle', 'Stages'],
    ['How does a smart speaker understand your question? Explain in simple steps.', 'It records the voice, converts speech to text, uses NLP to understand the meaning, finds an answer and speaks it back using text-to-speech.', 'Introduction to Artificial Intelligence', 'NLP'],
    ['Give two examples of Computer Vision being used in India.', 'FASTag/number-plate reading at toll booths and face recognition (DigiYatra) at airports; also crop-disease detection apps for farmers.', 'Introduction to Artificial Intelligence', 'Computer Vision'],
  ],
};

/** Paper sections: [section name, note, [questions with marks]] */
function buildSections(bank, layout) {
  let n = 0;
  const L = ['A', 'B', 'C', 'D'];
  const sections = [];
  layout.forEach(([name, note, kind, idxs, marks], order) => {
    const questions = idxs.map((i) => {
      n += 1;
      if (kind === 'mcq') {
        const [body, opts, correct, chapterName, topicName] = bank.mcq[i];
        return {
          number: n, printedNumber: n, type: 'mcq_single', body, marks, isApproved: true, chapterName, topicName,
          options: opts.map((o, k) => ({ label: L[k], body: o, isCorrect: k === correct })), answer: L[correct],
          difficulty: 'easy',
        };
      }
      const [body, answer, chapterName, topicName] = bank.written[i];
      const rubric = marks <= 3
        ? [{ point: 'Correct concept or definition', marks: Math.ceil(marks / 2) }, { point: 'Working or explanation', marks: marks - Math.ceil(marks / 2) }]
        : [{ point: 'Key idea stated correctly', marks: 2 }, { point: 'Steps or points developed fully', marks: Math.ceil((marks - 3) / 2) }, { point: 'Examples or supporting detail', marks: marks - 3 - Math.ceil((marks - 3) / 2) }, { point: 'Final answer or conclusion', marks: 1 }].filter((p) => p.marks > 0);
      return {
        number: n, printedNumber: n, type: marks >= 5 ? 'long_answer' : 'short_answer', body, answer, solution: answer, marks, rubric,
        isApproved: true, chapterName, topicName, difficulty: marks >= 5 ? 'hard' : 'medium',
      };
    });
    sections.push({ name, order, note, questions });
  });
  return sections;
}

/* Ability per pupil (share of marks they tend to get), per subject nudges. */
const ABILITY = [0.8, 0.9, 0.62, 0.74]; // Aarav, Diya, Kabir, Ananya
const SUBJ_NUDGE = { math: 0.06, sci: 0.02, eng: -0.03, hin: -0.06, sst: 0, comp: 0.08 };

function markSheet({ paper, ability, r, isAarav }) {
  const responses = [];
  const weak = new Set();
  for (const q of paper.sections.flatMap((s) => s.questions)) {
    const base = { questionId: q._id, questionNumber: q.number, printedQuestionNumber: q.printedNumber, maxMarks: q.marks, attempted: true, confidence: 0.92 };
    if (q.type === 'mcq_single') {
      const ok = r() < ability;
      const right = q.options.find((o) => o.isCorrect).label;
      const wrong = q.options.filter((o) => !o.isCorrect)[Math.floor(r() * 3)].label;
      if (!ok) weak.add(q.topicName);
      responses.push({ ...base, marksAwarded: ok ? q.marks : 0, isCorrect: ok, selectedLabels: [ok ? right : wrong], transcribedAnswer: ok ? right : wrong,
        feedback: ok ? null : `The correct option is ${right}.` });
      continue;
    }
    const earned = []; const missed = [];
    let got = 0;
    for (const p of q.rubric) {
      if (r() < ability - 0.1) { earned.push(p.point); got += p.marks; } else missed.push(p.point);
    }
    /* An unattempted long answer now and then for the weaker pupils. */
    const skipped = !isAarav && r() > ability + 0.3 && q.marks >= 5;
    if (skipped || missed.length) weak.add(q.topicName);
    responses.push({
      ...base,
      attempted: !skipped,
      marksAwarded: skipped ? 0 : got,
      isCorrect: skipped ? false : got === q.marks,
      transcribedAnswer: skipped ? null : (missed.length ? String(q.answer).split(/(?<=\.)\s/)[0] : q.answer),
      awardedPoints: skipped ? [] : earned,
      missedPoints: skipped ? q.rubric.map((p) => p.point) : missed,
      mistakes: !skipped && missed.length ? [`${missed[0]} was missing or incomplete.`] : [],
      feedback: skipped ? 'Not attempted — try every question, even a partial answer earns marks.'
        : missed.length ? `Good attempt. ${missed.join(' and ')} needed more detail.` : 'Well written — complete and to the point.',
    });
  }
  const marksObtained = responses.reduce((n, x) => n + x.marksAwarded, 0);
  const totalMarks = responses.reduce((n, x) => n + x.maxMarks, 0);
  return { responses, marksObtained, totalMarks, weakTopics: [...weak].slice(0, 3) };
}

/* ================================================================================================ */
export async function run() {
  await connect();
  const ids = loadIds();
  const oid = (x) => new mongoose.Types.ObjectId(String(x));
  const C = Object.fromEntries(Object.entries(ids.courses).map(([k, v]) => [k, oid(v)]));
  const S = Object.fromEntries(Object.entries(ids.subjects).map(([k, v]) => [k, oid(v)]));
  const T = Object.fromEntries(Object.entries(ids.teachers).map(([k, v]) => [k, oid(v)]));
  const TNAME = { math: 'Mrs Neha Verma', sci: 'Mr Rajesh Gupta', eng: 'Ms Priya Nair', hin: 'Mr Suresh Tiwari', sst: 'Mrs Kavita Joshi', comp: 'Mr Amit Patel' };
  const principal = oid(ids.principal);
  const aaravId = oid(ids.student);
  const pupils = await User.find({ _id: { $in: [ids.student, ...ids.classmates] } }).lean();
  const byId = new Map(pupils.map((p) => [String(p._id), p]));
  const roster = [ids.student, ...ids.classmates].map((id) => byId.get(String(id)));

  await wipe(Assignment, AssignmentSubmission, SchoolPost, Todo, Exam, Paper, AnswerSheet, ResultActivity, Test, TestQuestion,
    Question, TestAttempt, TestBookmark, PracticeQuestion, ActivityPoint, DueExtension);

  const counts = {};
  const points = []; // ActivityPoint rows
  const pointKeys = new Set();
  const addPoint = (user, kind, refId, at, course = null) => {
    const k = `${user}|${kind}|${refId}`;
    if (pointKeys.has(k)) return;
    pointKeys.add(k);
    const pts = { lesson_complete: 10, test_submit: 25, attendance: 15, assignment_submit: 10 }[kind];
    points.push({ user, course, kind, refId: String(refId), points: pts, day: new Date(at.getTime() + IST).toISOString().slice(0, 10), createdAt: at, updatedAt: at });
  };

  /* ---------------------------------------------------------------------------------------------
   * 1. ASSIGNMENTS (course work that is handed in and marked)
   * ------------------------------------------------------------------------------------------- */
  const itemFor = async (key) => (await ContentItem.findOne({ course: C[key] }).select('_id').lean())?._id || new mongoose.Types.ObjectId();
  const ASSIGN = [
    // key, title, instructions, dueAt, maxMarks, submission: { at, text, links, review: {marks, feedback, at} }
    ['math', 'Rational Numbers — Exercise 1.2 (Q1 to Q7)', 'Solve all questions in your notebook, then type your final answers here or attach a photo link. Show the steps for Q5 to Q7.', istAt(-3, 20), 10, null],
    ['sci', 'Labelled diagram: Plant cell and animal cell', 'Draw both cells side by side on an A4 sheet, label at least 8 parts and list three differences. Upload a photo link.', istAt(0, 23, 30), 10, null],
    ['eng', 'Letter to the Editor — Traffic near our school', 'Write a formal letter (120–150 words) to the editor of The Times of India about traffic congestion near the school gate. Follow the format taught in class.', istAt(2, 20), 10, null],
    ['sst', 'Map work: Major crops of India', 'On an outline map of India mark the main rice, wheat, cotton and tea growing states. Use a legend with colours.', istAt(6, 20), 10, null],
    ['eng', 'Book review: "The Best Christmas Present in the World"', 'Write a review of the story in about 150 words: plot, characters, your favourite moment and a rating out of 5.', istAt(10, 20), 15, null],
    ['hin', 'Essay: Mera Priya Tyohar', 'Write an essay of about 150 words on your favourite festival. Use at least five new words from Chapter 4.', istAt(-5, 20), 10,
      { at: istAt(-6, 18, 40), text: 'Diwali mera priya tyohar hai. Is din hum ghar ko diyon aur rangoli se sajate hain. Shaam ko Lakshmi puja hoti hai aur hum sab mithaiyan baantte hain. Yeh tyohar andhkar par prakash ki jeet ka sandesh deta hai…' }],
    ['math', 'Linear Equations — Worksheet 3', 'Solve the 10 word problems on the worksheet. Write the equation you formed for each one.', istAt(-8, 20), 10,
      { at: istAt(-9, 19, 15), text: 'Q1 x = 12\nQ2 x = 7/2\nQ3 Ages are 20 and 28 years\nQ4 Length 45 m, breadth 15 m\nQ5 x = -2\nQ6 Number is 18\nQ7 x = 4\nQ8 ₹350\nQ9 x = 27/10\nQ10 Speed 40 km/h', links: [{ name: 'Rough work (photo)', url: MEDIA.img('aarav-worksheet3', 800, 1000) }],
        review: { marks: 9, feedback: 'Excellent work, Aarav! Only Q8 has a small calculation slip — recheck the last step.', at: istAt(-6, 16) } }],
    ['comp', 'HTML basics: build your first web page', 'Create a page about yourself with a heading, a paragraph, an image and an ordered list of your hobbies. Share the link to your page or code.', istAt(-12, 20), 20,
      { at: istAt(-13, 17, 5), text: '<!DOCTYPE html>\n<html>\n<head><title>About Me</title></head>\n<body>\n<h1>Aarav Sharma</h1>\n<p>I study in Class 8-A. I love cricket and coding.</p>\n<img src="me.png" alt="Aarav">\n<ol><li>Cricket</li><li>Scratch games</li><li>Reading comics</li></ol>\n</body>\n</html>',
        links: [{ name: 'My page on CodePen', url: 'https://codepen.io/' }],
        review: { marks: 18, feedback: 'Very neat page and correct tags. Add a hyperlink next time to get full marks.', at: istAt(-10, 14) } }],
    ['sci', 'Microorganisms activity report', 'Do the curd-setting activity at home and write a one-page report: aim, material, method, observation and conclusion.', istAt(-15, 20), 10,
      { at: istAt(-14, 9, 30), text: 'Aim: To observe the role of Lactobacillus in curd formation.\nMethod: Added a spoon of curd to warm milk and left it for 6 hours.\nObservation: Milk thickened and turned sour.\nConclusion: Bacteria present in curd convert milk into curd.',
        review: { marks: 7, feedback: 'Good observation, but the report was a day late and the materials section is missing.', at: istAt(-11, 15) } }],
  ];
  const assignmentIds = {};
  for (const [i, [key, title, instructions, dueAt, maxMarks, sub]] of ASSIGN.entries()) {
    const a = await Assignment.create({
      course: C[key], item: await itemFor(key), title, instructions, dueAt, maxMarks, createdBy: T[key],
      attachments: i % 3 === 0 ? [{ name: 'Worksheet (PDF)', url: MEDIA.pdf }] : [],
    });
    const setOn = new Date(Math.min(dueAt.getTime() - 4 * 86400000, Date.now() - 86400000));
    await backdate(Assignment, a._id, setOn);
    assignmentIds[title] = a._id;
    if (sub) {
      const s = await AssignmentSubmission.create({
        assignment: a._id, course: C[key], user: aaravId, userName: 'Aarav Sharma', text: sub.text, links: sub.links || [],
        submittedAt: sub.at, status: sub.review ? 'reviewed' : 'submitted',
        ...(sub.review ? { marks: sub.review.marks, feedback: sub.review.feedback, reviewedBy: T[key], reviewedAt: sub.review.at } : {}),
      });
      await backdate(AssignmentSubmission, s._id, sub.at, sub.review?.at || sub.at);
      addPoint(aaravId, 'assignment_submit', a._id, sub.at, C[key]);
    }
    // Classmates hand in the older pieces too, so a teacher's list is not just Aarav.
    if (dueAt < new Date()) {
      for (const [j, mate] of roster.slice(1).entries()) {
        if ((i + j) % 3 === 0) continue;
        const at = new Date(dueAt.getTime() - (j + 1) * 3600000);
        await AssignmentSubmission.create({
          assignment: a._id, course: C[key], user: mate._id, userName: `${mate.firstName} ${mate.lastName}`,
          text: 'Submitted in class notebook — photo attached.', links: [{ name: 'Photo', url: MEDIA.img(`hw-${i}-${j}`, 800, 1000) }], submittedAt: at,
        });
      }
    }
  }
  counts.assignments = ASSIGN.length;

  /* ---------------------------------------------------------------------------------------------
   * 2. SCHOOL POSTS: homework, notes, date sheet, sample papers
   * ------------------------------------------------------------------------------------------- */
  const dateSheetDays = schoolDays(5, 6);
  const DS = [['math', 'Mathematics'], ['sci', 'Science'], ['eng', 'English'], ['sst', 'Social Science'], ['hin', 'Hindi'], ['ai', 'Artificial Intelligence']];
  const POSTS = [
    ['math', 'homework', 'Exercise 6.2 — Q1 to Q6 (square roots by prime factorisation)', 'Do all six in the maths notebook. Show the factor tree for each number.', istYmd(-1), [], -3],
    ['sci', 'homework', 'Read "Coal and Petroleum" and answer back exercise Q1–5', 'Answer in the science notebook. Q5 needs a labelled diagram of petroleum refining.', istYmd(0), [], -2],
    ['eng', 'homework', 'Learn spelling list 7 and use any 5 words in sentences', 'Spelling test on these words in Thursday\'s class.', istYmd(1), [{ url: MEDIA.pdf, name: 'Spelling list 7.pdf', type: 'pdf' }], -1],
    ['hin', 'homework', 'Paath 7 "Kabir ki Saakhiyan" — prashn-uttar 1 se 4', 'Uttar Hindi copy mein saaf likhkar laayein.', istYmd(3), [], -1],
    ['sst', 'homework', 'Prepare a timeline: Revolt of 1857', 'A4 sheet, at least 8 events with dates. Pictures are welcome.', istYmd(4), [], 0],
    ['math', 'note', 'Squares and Square Roots — formula sheet', 'All properties, patterns and shortcuts from Chapter 6 on one page. Keep it for revision.', '', [{ url: MEDIA.pdf, name: 'Ch6 formula sheet.pdf', type: 'pdf' }], -6],
    ['sci', 'note', 'Combustion and Flame — chapter summary notes', 'Key terms (ignition temperature, inflammable substances, calorific value) with a labelled flame diagram.', '', [{ url: MEDIA.pdf, name: 'Combustion notes.pdf', type: 'pdf' }, { url: MEDIA.img('flame-zones', 800, 600), name: 'Flame zones.jpg', type: 'image' }], -9],
    ['math', 'datesheet', 'Periodic Test 2 — Date Sheet (Class 8)',
      DS.map(([, n], i) => `${istYmd(dateSheetDays[i])}: ${n}`).join('\n') + '\nAll papers 9:00–10:30 am. Reach school by 8:40 am.',
      istYmd(dateSheetDays[0]), [{ url: MEDIA.pdf, name: 'PT2 date sheet.pdf', type: 'pdf' }], -4],
  ];
  for (const [key, kind, title, description, dueDate, attachments, setDays] of POSTS) {
    const p = await SchoolPost.create({
      course: C[key], kind, title, description, subject: SUBJECT_NAME[key], dueDate, attachments,
      createdBy: kind === 'datesheet' ? principal : T[key], createdByName: kind === 'datesheet' ? 'Dr. Meena Saxena' : TNAME[key],
    });
    await backdate(SchoolPost, p._id, istAt(setDays, 15, 10));
  }
  const SAMPLES = [
    ['math', 'Mathematics — Annual Exam Paper 2025', 2025, 'school', true],
    ['sci', 'Science — CBSE Sample Paper (Class 8)', 2025, 'cbse_sample', true],
    ['eng', 'English — Half Yearly Question Paper 2024', 2024, 'school', false],
    ['sst', 'Social Science — Practice Paper (Board pattern)', 2024, 'board', true],
  ];
  for (const [i, [key, title, year, source, sol]] of SAMPLES.entries()) {
    const p = await SchoolPost.create({
      course: C[key], kind: 'sample_paper', title, subject: SUBJECT_NAME[key], paperYear: year, paperSource: source,
      description: 'Attempt it in 3 hours without the book, then check against the solutions.',
      attachments: [{ url: MEDIA.pdf, name: `${title}.pdf`, type: 'pdf' }],
      solutions: sol ? [{ url: MEDIA.pdf, name: 'Marking scheme.pdf', type: 'pdf' }] : [],
      createdBy: T[key], createdByName: TNAME[key],
    });
    await backdate(SchoolPost, p._id, istAt(-20 + i * 3, 12));
  }
  counts.schoolPosts = POSTS.length + SAMPLES.length;

  /* ---------------------------------------------------------------------------------------------
   * 3. EXAMS: Periodic Test 2 date sheet (upcoming), Unit Test 1 + Half Yearly (released)
   * ------------------------------------------------------------------------------------------- */
  const examIds = {};
  for (const [i, [key, name]] of DS.entries()) {
    const e = await Exam.create({
      title: `Class 8 Periodic Test 2 ${name}`, classGroup: '8', sections: ['A'], scheduledAt: istAt(dateSheetDays[i], 9, 0),
      durationMinutes: 90, totalMarks: 40, status: 'awaiting_paper', createdBy: T[key],
    });
    examIds[`pt2-${key}`] = e._id;
  }
  // Annual Examination — scheduled for March, papers not set yet.
  const annualDays = schoolDays(92, DS.length);
  for (const [i, [key, name]] of DS.entries()) {
    const e = await Exam.create({
      title: `Class 8 Annual Examination ${name}`, classGroup: '8', sections: ['A'], scheduledAt: istAt(annualDays[i], 9, 0),
      durationMinutes: 180, totalMarks: 80, status: 'awaiting_paper', createdBy: T[key],
    });
    examIds[`annual-${key}`] = e._id;
  }

  const UT1_LAYOUT = [
    ['Section A', 'Q1 to Q3 carry 2 marks each.', 'mcq', [0, 1, 2], 2],
    ['Section B', 'Q4 and Q5 carry 3 marks each.', 'written', [0, 1], 3],
    ['Section C', 'Q6 carries 8 marks.', 'written', [2], 8],
  ]; // 20 marks
  const HY_LAYOUT = [
    ['Section A', 'Q1 to Q4 carry 1 mark each.', 'mcq', [0, 1, 2, 3], 1],
    ['Section B', 'Q5 to Q7 carry 4 marks each.', 'written', [0, 1, 2], 4],
    ['Section C', 'Q8 to Q10 carry 8 marks each.', 'written', [3, 4, 5], 8],
  ]; // 40 marks
  const PAST = [
    { name: 'Unit Test 1', bank: UT1, layout: UT1_LAYOUT, days: schoolDays(-142, 6), published: istAt(-128, 17), duration: 60 },
    { name: 'Periodic Test 1', bank: UT1, layout: UT1_LAYOUT, days: schoolDays(-112, 6), published: istAt(-100, 17), duration: 60 },
    { name: 'Half Yearly', bank: HY, layout: HY_LAYOUT, days: schoolDays(-74, 6), published: istAt(-58, 17), duration: 150 },
    { name: 'Unit Test 2', bank: HY, layout: UT1_LAYOUT, days: schoolDays(-30, 6), published: istAt(-18, 17), duration: 60 },
  ];
  let sheetCount = 0; let examCount = DS.length; let paperCount = 0;
  for (const ex of PAST) {
    const keys = EXAM_KEYS.filter((k) => ex.bank[k]);
    for (const [i, key] of keys.entries()) {
      const paper = await Paper.create({
        name: `Class 8 ${ex.name} ${SUBJECT_NAME[key]}`, classGroup: '8', subject: S[key], status: 'approved', source: 'composed',
        nameWasChosen: true, sections: buildSections(ex.bank[key], ex.layout), durationMinutes: ex.duration,
        approvedBy: T[key], approvedAt: istAt(ex.days[0] - 10, 12), createdBy: T[key],
      });
      paperCount += 1;
      const exam = await Exam.create({
        title: `Class 8 ${ex.name} ${SUBJECT_NAME[key]}`, paper: paper._id, classGroup: '8', sections: ['A'],
        scheduledAt: istAt(ex.days[i], 9, 0), durationMinutes: ex.duration, totalMarks: paper.totalMarks,
        status: 'published', publishedAt: ex.published, publishedBy: principal, releaseTitle: ex.name,
        paperAssigned: { by: T[key], byName: TNAME[key], at: istAt(ex.days[0] - 7, 12) }, createdBy: T[key],
      });
      examCount += 1;
      examIds[`${ex.name}-${key}`] = exam._id;
      for (const [p, pupil] of roster.entries()) {
        const r = rng((ex.name.length * 131 + i * 17 + p * 7919) >>> 0);
        const ability = Math.min(0.97, ABILITY[p] + (SUBJ_NUDGE[key] || 0) + (ex.name === 'Half Yearly' ? 0.03 : 0));
        const m = markSheet({ paper, ability, r, isAarav: p === 0 });
        const pct = m.totalMarks ? m.marksObtained / m.totalMarks : 0;
        await AnswerSheet.create({
          exam: exam._id, student: pupil._id, studentName: `${pupil.firstName} ${pupil.lastName}`,
          scholarNo: pupil.academic.scholarNo, rollNo: pupil.academic.rollNo, status: 'marked',
          marksObtained: m.marksObtained, totalMarks: m.totalMarks, responses: m.responses,
          identification: { method: 'manual' },
          marking: {
            model: 'teacher', passes: 1, finishedAt: new Date(ex.published.getTime() - 5 * 86400000),
            overallFeedback: pct >= 0.85 ? 'Excellent paper — accurate and well presented.' : pct >= 0.7 ? 'Good work. Revise the topics listed below to move up a band.' : 'Needs more practice. Focus on writing complete answers with all steps.',
            weakTopics: m.weakTopics,
          },
          uploadedBy: T[key], createdBy: T[key],
        });
        sheetCount += 1;
      }
    }
  }
  counts.exams = examCount; counts.papers = paperCount; counts.answerSheets = sheetCount;

  /* ---------------------------------------------------------------------------------------------
   * 4. TO-DOS (Aarav's own)
   * ------------------------------------------------------------------------------------------- */
  const TODOS = [
    { title: 'Finish the plant and animal cell diagram', notes: 'Colour the chloroplasts green. Upload the photo before 11:30 pm.', dueDate: istYmd(0), dueTime: '19:00', priority: 'high',
      link: { kind: 'assignment', courseId: C.sci, itemId: assignmentIds['Labelled diagram: Plant cell and animal cell'], label: 'Science assignment' } },
    { title: 'Practise 10 square-root questions', notes: 'Use the practice bank — Chapter 6.', dueDate: istYmd(1), dueTime: '', priority: 'medium' },
    { title: 'Return "Wings of Fire" to the library', notes: '', dueDate: istYmd(2), dueTime: '', priority: 'low' },
    { title: 'Revise Rational Numbers and Linear Equations for Periodic Test 2', notes: 'Redo Exercise 1.2 and Worksheet 3 mistakes.', dueDate: istYmd(dateSheetDays[0] - 1), dueTime: '18:00', priority: 'high',
      link: { kind: 'exam', itemId: examIds['pt2-math'], label: 'Class 8 Periodic Test 2 Mathematics' } },
    { title: 'Ask Mrs Verma about Q8 in the Half Yearly maths paper', notes: 'I lost marks on the long-division step.', dueDate: '', dueTime: '', priority: 'medium',
      link: { kind: 'result', itemId: examIds['Half Yearly-math'], label: 'Class 8 Half Yearly Mathematics' } },
    { title: 'Submit Hindi essay', notes: '', dueDate: istYmd(-5), dueTime: '20:00', priority: 'medium', done: true, doneAt: istAt(-6, 18, 45) },
  ];
  for (const [i, t] of TODOS.entries()) {
    const row = await Todo.create({ student: aaravId, ...t });
    await backdate(Todo, row._id, istAt(-7 + i, 17, 30), t.doneAt || istAt(-7 + i, 17, 30));
  }
  counts.todos = TODOS.length;

  /* ---------------------------------------------------------------------------------------------
   * 5. ONLINE TESTS (question bank → tests → attempts)
   * ------------------------------------------------------------------------------------------- */
  const mkQ = (course, tags, text, options, correct, explanation, marks = 1, negativeMarks = 0) => ({
    course, tags, type: 'single', text, marks, negativeMarks, explanation, createdBy: null,
    options: options.map((o, k) => ({ text: o, isCorrect: k === correct })), difficulty: 'medium',
  });
  const TESTS = [
    {
      key: 'mathOpen', course: 'math', title: 'Maths Weekly Test — Squares and Cubes', mode: 'exam',
      description: 'Five quick questions on Chapters 6 and 7. One attempt only.',
      instructions: 'You have 15 minutes. Each question carries 2 marks; 0.5 is deducted for a wrong answer. Do not switch tabs — leaving full screen is recorded.',
      availableFrom: istAt(-1, 8), availableTo: istAt(3, 20), durationMin: 15, maxAttempts: 1, proctored: true, maxViolations: 3, passPercent: 40,
      qs: [
        ['Evaluate: $\\sqrt{\\frac{144}{225}}$', ['$\\frac{12}{15}$', '$\\frac{4}{5}$', 'Both A and B', '$\\frac{2}{3}$'], 2, '$\\sqrt{144} = 12$ and $\\sqrt{225} = 15$, so the value is $\\frac{12}{15} = \\frac{4}{5}$.'],
        ['What is $(-3)^3 + 2^3$?', ['$-19$', '$35$', '$-35$', '$19$'], 0, '$(-3)^3 = -27$ and $2^3 = 8$, so the sum is $-19$.'],
        ['Which of these is a perfect cube?', ['$100$', '$125$', '$150$', '$175$'], 1, '$125 = 5 \\times 5 \\times 5 = 5^3$.'],
        ['The number of non-square numbers between $n^2$ and $(n+1)^2$ is:', ['$n$', '$n + 1$', '$2n$', '$2n + 1$'], 2, 'There are $2n$ numbers between consecutive squares $n^2$ and $(n+1)^2$.'],
        ['If $x^2 = 1.69$, then $x$ (positive) is:', ['$0.13$', '$1.3$', '$13$', '$0.013$'], 1, '$1.3 \\times 1.3 = 1.69$.'],
      ],
      marks: 2, neg: 0.5,
    },
    {
      key: 'sciDone', course: 'sci', title: 'Science Quiz — Synthetic Fibres and Plastics', mode: 'exam',
      description: 'Chapter 3 quiz, held last week.',
      instructions: '10 minutes, 5 questions, 1 mark each. No negative marking.',
      availableFrom: istAt(-10, 9), availableTo: istAt(-8, 20), durationMin: 10, maxAttempts: 1, passPercent: 40,
      qs: [
        ['Rayon is also called:', ['Artificial silk', 'Artificial wool', 'Nylon', 'Polyester'], 0, 'Rayon is made from wood pulp and resembles silk, so it is called artificial silk.'],
        ['Which plastic is used for non-stick cookware?', ['PVC', 'Teflon', 'Bakelite', 'Melamine'], 1, 'Teflon (PTFE) does not let oil and water stick to it.'],
        ['Thermosetting plastics:', ['Soften on heating', 'Do not soften on heating', 'Are biodegradable', 'Melt in water'], 1, 'Once moulded, thermosetting plastics like Bakelite cannot be softened by heating.'],
        ['PET is a type of:', ['Polyester', 'Acrylic', 'Rayon', 'Nylon'], 0, 'PET (polyethylene terephthalate) is a familiar form of polyester.'],
        ['The 4R principle stands for Reduce, Reuse, Recycle and:', ['Repair', 'Recover', 'Refuse', 'Reform'], 1, 'Reduce, Reuse, Recycle and Recover.'],
      ],
      marks: 1, neg: 0,
    },
    {
      key: 'engSoon', course: 'eng', title: 'English Grammar Test — Tenses and Voice', mode: 'exam',
      description: 'Online grammar test before Periodic Test 2.',
      instructions: '20 minutes, 5 questions. Read each sentence carefully.',
      availableFrom: istAt(2, 10), availableTo: istAt(2, 18), durationMin: 20, maxAttempts: 1,
      qs: [
        ['Choose the passive form: "They are building a bridge."', ['A bridge is built by them.', 'A bridge is being built by them.', 'A bridge was being built.', 'A bridge has been built.'], 1, 'Present continuous passive: is/are + being + past participle.'],
        ['"I ___ my homework already."', ['did', 'have done', 'do', 'had do'], 1, '"Already" goes with the present perfect.'],
        ['"She ___ when the phone rang."', ['slept', 'was sleeping', 'is sleeping', 'sleeps'], 1, 'Past continuous for an action interrupted by another.'],
        ['"By next year, we ___ here for ten years."', ['will live', 'will have lived', 'lived', 'are living'], 1, 'Future perfect for an action completed by a future time.'],
        ['"The letter ___ yesterday."', ['posted', 'was posted', 'is posted', 'has posted'], 1, 'Simple past passive.'],
      ],
      marks: 1, neg: 0,
    },
    {
      key: 'sstMissed', course: 'sst', title: 'Social Science Quiz — Resources', mode: 'exam',
      description: 'Chapter 1 Geography quiz.',
      instructions: '10 minutes, 4 questions.',
      availableFrom: istAt(-6, 9), availableTo: istAt(-4, 20), durationMin: 10, maxAttempts: 1,
      qs: [
        ['Which is a human-made resource?', ['Water', 'Bridge', 'Forest', 'Coal'], 1, 'Bridges are made by people using natural resources.'],
        ['Resources that are found everywhere are called:', ['Localised', 'Ubiquitous', 'Potential', 'Actual'], 1, 'Ubiquitous resources, like air, are found everywhere.'],
        ['Human resource refers to:', ['Money', 'People with skills', 'Land', 'Machines'], 1, 'People are a resource when they have knowledge and skills.'],
        ['Patent means:', ['Exclusive right over an idea', 'A tax', 'A licence to drive', 'A machine'], 0, 'A patent is an exclusive right over an idea or invention.'],
      ],
      marks: 1, neg: 0,
    },
    {
      key: 'mathPractice', course: 'math', title: 'Practice Set — Linear Equations', mode: 'practice',
      description: 'Untimed practice. Retake as often as you like.',
      instructions: 'No timer. Answers and explanations are shown after you submit.',
      availableFrom: null, availableTo: null, durationMin: null, maxAttempts: null,
      qs: [
        ['Solve: $5x - 3 = 2x + 9$', ['$x = 2$', '$x = 4$', '$x = 3$', '$x = 6$'], 1, '$3x = 12$, so $x = 4$.'],
        ['Solve: $\\frac{2x}{3} = 8$', ['$x = 12$', '$x = 16$', '$x = 6$', '$x = 24$'], 0, 'Multiply both sides by $\\frac{3}{2}$: $x = 12$.'],
        ['The sum of two consecutive numbers is 41. The smaller number is:', ['$19$', '$20$', '$21$', '$22$'], 1, '$x + (x+1) = 41$ gives $x = 20$.'],
        ['If $3(x - 2) = 12$, then $x =$', ['$4$', '$6$', '$2$', '$8$'], 1, '$x - 2 = 4$, so $x = 6$.'],
      ],
      marks: 1, neg: 0,
    },
  ];
  const testDocs = {};
  let questionCount = 0;
  for (const [ti, t] of TESTS.entries()) {
    const test = await Test.create({
      course: C[t.course], title: t.title, description: t.description, instructions: t.instructions, mode: t.mode,
      availableFrom: t.availableFrom, availableTo: t.availableTo, durationMin: t.durationMin, maxAttempts: t.maxAttempts,
      proctored: !!t.proctored, maxViolations: t.maxViolations ?? null, passPercent: t.passPercent ?? null,
      showResultsImmediately: true, thumbnailUrl: MEDIA.img(`test-${t.key}`), tags: [SUBJECT_NAME[t.course], 'Class 8'],
      status: 'published', publishedAt: istAt(-12 + ti, 10), createdBy: T[t.course], order: ti,
    });
    const qs = [];
    for (const [k, [text, opts, correct, expl]] of t.qs.entries()) {
      const q = await Question.create({ ...mkQ(C[t.course], [SUBJECT_NAME[t.course], t.key], text, opts, correct, expl, t.marks, t.neg), createdBy: T[t.course] });
      await TestQuestion.create({ test: test._id, question: q._id, order: k, createdBy: T[t.course] });
      qs.push(q);
      questionCount += 1;
    }
    await Test.updateOne({ _id: test._id }, { questionCount: qs.length, totalMarks: qs.length * t.marks });
    testDocs[t.key] = { test, qs, def: t };
  }
  counts.tests = TESTS.length; counts.questions = questionCount;

  /* Finished attempts on the Science quiz (Aarav + classmates) and two practice runs by Aarav. */
  const snapshotOf = (qs) => qs.map((q, i) => ({
    question: q._id, type: q.type, text: q.text, imageUrl: q.imageUrl,
    options: q.options.map((o) => ({ optionId: String(o._id), text: o.text, imageUrl: o.imageUrl, isCorrect: o.isCorrect })),
    acceptedAnswers: [], marks: q.marks, negativeMarks: q.negativeMarks, explanation: q.explanation, order: i, section: null,
  }));
  async function seedAttempt({ key, pupil, picks, startedAt, minutes, attemptNo = 1 }) {
    const { test, qs, def } = testDocs[key];
    const snapshot = snapshotOf(qs);
    let score = 0;
    const answers = snapshot.map((s, i) => {
      const pick = picks[i];
      if (pick == null) return { questionId: s.question, selectedOptionIds: [], textAnswer: '', savedAt: startedAt, awarded: 0, correct: false };
      const opt = s.options[pick];
      const ok = !!opt.isCorrect;
      const awarded = ok ? s.marks : -s.negativeMarks;
      score += awarded;
      return { questionId: s.question, selectedOptionIds: [opt.optionId], textAnswer: '', savedAt: new Date(startedAt.getTime() + (i + 1) * 60000), awarded, correct: ok };
    });
    score = Math.max(0, score);
    const maxScore = snapshot.reduce((n, s) => n + s.marks, 0);
    const percent = Math.round((score / maxScore) * 100);
    const submittedAt = new Date(startedAt.getTime() + minutes * 60000);
    await TestAttempt.create({
      test: test._id, course: test.course, user: pupil._id, userName: `${pupil.firstName} ${pupil.lastName}`, attemptNo,
      status: 'submitted', startedAt, expiresAt: def.durationMin ? new Date(startedAt.getTime() + def.durationMin * 60000) : null,
      submittedAt, snapshot, answers, score, maxScore, percent,
      passed: def.passPercent != null ? percent >= def.passPercent : null,
    });
    addPoint(pupil._id, 'test_submit', test._id, submittedAt, test.course);
  }
  const correctIdx = (key) => TESTS.find((t) => t.key === key).qs.map((q) => q[2]);
  const sciKey = correctIdx('sciDone');
  await seedAttempt({ key: 'sciDone', pupil: roster[0], picks: [sciKey[0], sciKey[1], (sciKey[2] + 1) % 4, sciKey[3], sciKey[4]], startedAt: istAt(-9, 16, 5), minutes: 7 });
  await seedAttempt({ key: 'sciDone', pupil: roster[1], picks: sciKey, startedAt: istAt(-9, 17, 20), minutes: 6 });
  await seedAttempt({ key: 'sciDone', pupil: roster[2], picks: [sciKey[0], (sciKey[1] + 1) % 4, (sciKey[2] + 1) % 4, sciKey[3], null], startedAt: istAt(-8, 18), minutes: 9 });
  await seedAttempt({ key: 'sciDone', pupil: roster[3], picks: [sciKey[0], sciKey[1], sciKey[2], (sciKey[3] + 1) % 4, sciKey[4]], startedAt: istAt(-8, 11, 40), minutes: 8 });
  const prKey = correctIdx('mathPractice');
  await seedAttempt({ key: 'mathPractice', pupil: roster[0], picks: [prKey[0], (prKey[1] + 2) % 4, prKey[2], (prKey[3] + 1) % 4], startedAt: istAt(-4, 19), minutes: 6, attemptNo: 1 });
  await seedAttempt({ key: 'mathPractice', pupil: roster[0], picks: prKey, startedAt: istAt(-2, 19, 30), minutes: 5, attemptNo: 2 });
  counts.testAttempts = 6;

  await TestBookmark.create({ user: aaravId, test: testDocs.mathOpen.test._id });
  await TestBookmark.create({ user: aaravId, test: testDocs.mathPractice.test._id });
  counts.testBookmarks = 2;

  /* ---------------------------------------------------------------------------------------------
   * 6. PRACTICE BANK (class 8): [subject, chapterNo, chapter, topic, type, text, options|answer, correct, solution, difficulty]
   * ------------------------------------------------------------------------------------------- */
  const PQ = [
    ['Mathematics', 1, 'Rational Numbers', 'Properties', 'mcq', 'Which property is shown by $\\frac{2}{3} + \\frac{1}{4} = \\frac{1}{4} + \\frac{2}{3}$?', ['Associative', 'Commutative', 'Distributive', 'Closure'], 1, 'Changing the order of addition does not change the sum — that is the commutative property.', 'easy'],
    ['Mathematics', 1, 'Rational Numbers', 'Properties', 'mcq', 'The reciprocal of $-\\frac{5}{8}$ is:', ['$\\frac{5}{8}$', '$-\\frac{8}{5}$', '$\\frac{8}{5}$', '$-\\frac{5}{8}$'], 1, 'Reciprocal $= \\frac{1}{x}$; $\\frac{1}{-5/8} = -\\frac{8}{5}$.', 'easy'],
    ['Mathematics', 1, 'Rational Numbers', 'Number line', 'short', 'Find two rational numbers between $-\\frac{1}{3}$ and $\\frac{1}{2}$.', '0 and $\\frac{1}{4}$', 0, 'Any numbers between $-0.33$ and $0.5$ work, e.g. $0$ and $\\frac{1}{4}$. Convert both to denominator 12 to list more: $-\\frac{4}{12}$ to $\\frac{6}{12}$.', 'medium'],
    ['Mathematics', 2, 'Linear Equations in One Variable', 'Solving equations', 'mcq', 'Solve $\\frac{x - 5}{3} = \\frac{x - 3}{5}$.', ['$x = 6$', '$x = 8$', '$x = 9$', '$x = 4$'], 1, 'Cross-multiply: $5(x - 5) = 3(x - 3)$, so $5x - 25 = 3x - 9$, $2x = 16$ and $x = 8$.', 'medium'],
    ['Mathematics', 2, 'Linear Equations in One Variable', 'Word problems', 'short', 'The perimeter of a rectangle is 13 cm and its width is $2\\frac{3}{4}$ cm. Find its length.', '$3\\frac{3}{4}$ cm', 0, '$2(l + 2.75) = 13$, so $l + 2.75 = 6.5$ and $l = 3.75$ cm $= 3\\frac{3}{4}$ cm.', 'medium'],
    ['Mathematics', 6, 'Squares and Square Roots', 'Perfect squares', 'mcq', 'Which of these numbers is NOT a perfect square?', ['1024', '2061', '3136', '1296'], 1, '$45^2 = 2025$ and $46^2 = 2116$, so 2061 lies between two consecutive squares and is not a perfect square. ($1024 = 32^2$, $3136 = 56^2$, $1296 = 36^2$.)', 'medium'],
    ['Mathematics', 6, 'Squares and Square Roots', 'Square roots', 'short', 'Find $\\sqrt{7056}$ using prime factorisation.', '84', 0, '$7056 = 2^4 \\times 3^2 \\times 7^2$, so $\\sqrt{7056} = 2^2 \\times 3 \\times 7 = 84$.', 'medium'],
    ['Mathematics', 6, 'Squares and Square Roots', 'Pythagorean triplets', 'mcq', 'Which is a Pythagorean triplet with smallest member 8?', ['8, 15, 17', '8, 10, 12', '8, 12, 16', '8, 16, 18'], 0, 'Use $2m, m^2 - 1, m^2 + 1$ with $m = 4$: 8, 15, 17. Check $8^2 + 15^2 = 289 = 17^2$.', 'easy'],
    ['Mathematics', 7, 'Cubes and Cube Roots', 'Cube roots', 'mcq', '$\\sqrt[3]{-512}$ equals:', ['$8$', '$-8$', '$-6$', '$16$'], 1, '$(-8)^3 = -512$.', 'easy'],
    ['Science', 3, 'Synthetic Fibres and Plastics', 'Types of fibres', 'mcq', 'Which fibre is called "artificial silk"?', ['Nylon', 'Rayon', 'Acrylic', 'Polyester'], 1, 'Rayon is obtained from wood pulp and looks like silk.', 'easy'],
    ['Science', 3, 'Synthetic Fibres and Plastics', 'Plastics', 'short', 'Why should we avoid burning plastic waste?', 'It releases poisonous gases.', 0, 'Burning plastics releases toxic gases such as dioxins that pollute the air and harm health. Use the 4R principle instead.', 'easy'],
    ['Science', 4, 'Materials: Metals and Non-Metals', 'Physical properties', 'mcq', 'Which non-metal is a good conductor of electricity?', ['Sulphur', 'Graphite', 'Phosphorus', 'Iodine'], 1, 'Graphite (a form of carbon) conducts electricity — used in pencil leads and electrodes.', 'medium'],
    ['Science', 4, 'Materials: Metals and Non-Metals', 'Chemical properties', 'short', 'What happens when a copper vessel is left in moist air for a long time?', 'A green coating of basic copper carbonate forms.', 0, 'Copper reacts with moist air (oxygen, carbon dioxide and water) to form a green layer of copper hydroxide and copper carbonate.', 'medium'],
    ['Science', 6, 'Combustion and Flame', 'Ignition temperature', 'mcq', 'A matchstick does not catch fire on its own at room temperature because:', ['It has no fuel', 'Room temperature is below its ignition temperature', 'There is no oxygen', 'It is wet'], 1, 'A substance burns only when heated to its ignition temperature.', 'easy'],
    ['Science', 6, 'Combustion and Flame', 'Fire control', 'short', 'Why is water not used to put out a fire caused by electricity?', 'Water conducts electricity.', 0, 'Water conducts electricity and can give a shock to the person; use a CO₂ extinguisher after switching off the mains.', 'easy'],
    ['English', 1, 'The Best Christmas Present in the World', 'Comprehension', 'mcq', 'What did the narrator find in the desk?', ['A diary', 'A letter in a tin box', 'A photograph', 'A key'], 1, 'He found a small tin box with a letter written by Jim Macpherson to his wife Connie.', 'easy'],
    ['English', 1, 'The Best Christmas Present in the World', 'Comprehension', 'short', 'Why was Connie\'s visit the best Christmas present?', 'She believed Jim had come home.', 0, 'Old Connie mistook the narrator for her husband Jim, who had promised to come home by Christmas. For her, his "return" was the best present.', 'medium'],
    ['English', 3, 'Grammar', 'Reported speech', 'mcq', 'Change to reported speech: She said, "I will come tomorrow."', ['She said she will come tomorrow.', 'She said that she would come the next day.', 'She says she would come tomorrow.', 'She said that I will come.'], 1, '"Will" becomes "would" and "tomorrow" becomes "the next day".', 'medium'],
    ['English', 3, 'Grammar', 'Active and passive', 'short', 'Change to passive: "The teacher praised Riya."', 'Riya was praised by the teacher.', 0, 'Object becomes subject; simple past passive uses was/were + past participle.', 'easy'],
    ['Social Science', 1, 'Resources', 'Types of resources', 'mcq', 'Wind energy is an example of a:', ['Non-renewable resource', 'Renewable resource', 'Human-made resource', 'Localised resource'], 1, 'Wind is replenished naturally, so it is renewable.', 'easy'],
    ['Social Science', 1, 'Resources', 'Conservation', 'short', 'Give two ways to conserve water at home.', 'Turn off taps; reuse RO waste water.', 0, 'Turn off the tap while brushing, fix leaks, reuse RO waste water for mopping, and collect rainwater.', 'easy'],
    ['Social Science', 5, 'When People Rebel', 'Revolt of 1857', 'mcq', 'Who was proclaimed the leader of the rebels at Delhi in 1857?', ['Nana Saheb', 'Bahadur Shah Zafar', 'Rani Lakshmibai', 'Tantia Tope'], 1, 'The sepoys from Meerut reached Delhi and proclaimed the Mughal emperor Bahadur Shah Zafar their leader.', 'easy'],
    ['Social Science', 5, 'When People Rebel', 'Causes', 'short', 'What was the Doctrine of Lapse?', 'If a ruler died without a male heir, the kingdom would become part of Company territory.', 0, 'Introduced by Lord Dalhousie: a kingdom passed to the Company if its ruler died without a natural male heir — Satara, Jhansi and Nagpur were annexed this way.', 'medium'],
  ];
  const orderIn = new Map();
  const practiceRows = PQ.map(([subject, chapterNo, chapter, topic, type, text, x, correct, solution, difficulty]) => {
    const k = `${subject}|${chapterNo}|${topic}`;
    const order = (orderIn.get(k) || 0) + 1;
    orderIn.set(k, order);
    return {
      key: `c8-${subject.toLowerCase().replace(/\s+/g, '-')}-${chapterNo}-${topic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${order}`,
      classGroup: '8', subject, chapterNo, chapter, topic, order, type, text, solution, difficulty, source: 'local seed',
      ...(type === 'mcq' ? { options: x, correctIndex: correct } : { answer: x }),
    };
  });
  await PracticeQuestion.create(practiceRows);
  counts.practiceQuestions = practiceRows.length;

  /* ---------------------------------------------------------------------------------------------
   * 7. POINTS LEDGER — lessons finished most days for three weeks (streaks, points badges)
   * ------------------------------------------------------------------------------------------- */
  const subjectKeys = Object.keys(C);
  for (const [p, pupil] of roster.entries()) {
    const r = rng(4242 + p);
    const span = p === 0 ? 40 : 25;
    for (let d = span; d >= 0; d -= 1) {
      if (d === 0 && p !== 0) continue;
      // Aarav: every day for the last 16 days (incl. today); patchier before that. Classmates: patchy.
      const active = p === 0 ? (d <= 15 || r() < 0.6) : r() < ABILITY[p] - 0.1;
      if (!active || (p === 0 && d > 15 && isSunday(-d))) continue;
      const lessons = 1 + Math.floor(r() * 3);
      for (let l = 0; l < lessons; l += 1) {
        const key = subjectKeys[Math.floor(r() * subjectKeys.length)];
        addPoint(pupil._id, 'lesson_complete', `seed-lesson-${key}-${d}-${l}`, istAt(-d, 17 + l, 10 + l * 7), C[key]);
      }
    }
  }
  await ActivityPoint.insertMany(points);
  counts.activityPoints = points.length;

  counts.resultActivity = 0; counts.dueExtensions = 0;
  console.log('[30-exams]', JSON.stringify(counts));
  return counts;
}

if (isMain(import.meta.url)) {
  run().then(() => mongoose.disconnect()).catch((e) => { console.error(e); process.exit(1); });
}
