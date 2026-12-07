const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./pool');

async function initDatabase() {
  const shouldReset = process.argv.includes('--reset');
  const isCleanMode = process.argv.includes('--clean');
  const client = await pool.connect();

  try {
    if (shouldReset) {
      console.log('Resetting existing DSA Adventure tables...');
      await client.query(`
        DROP TABLE IF EXISTS
          game_submissions,
          games,
          adventure_badges,
          class_enrollments,
          classrooms,
          feedback,
          progress,
          quiz_attempts,
          questions,
          quizzes,
          algorithms,
          data_structures,
          topics,
          users
        CASCADE;
      `);
    }

    console.log('Applying schema.sql...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query(schemaSql);

    const { rows: existingUsers } = await client.query('SELECT COUNT(*)::int AS count FROM users');
    if (existingUsers[0].count > 0) {
      console.log('Database already contains users. Skipping duplicate seed (use npm run db:reset or npm run db:clean to rebuild).');
      return;
    }

    console.log(
      isCleanMode
        ? 'Seeding clean database (core curriculum, practice challenges, and default admin)...'
        : 'Seeding database with demo data...'
    );
    await client.query('BEGIN');

    const adminHash = await bcrypt.hash('admin123', 10);

    const adminRes = await client.query(
      `INSERT INTO users (name, username, password_hash, role, is_active, adventure_points, classroom_points)
       VALUES ('Instructor Admin', 'admin', $1, 'ADMIN', TRUE, 0, 0)
       RETURNING user_id, username, role`,
      [adminHash]
    );
    const admin = adminRes.rows[0];

    const topicRes = await client.query(
      `INSERT INTO topics (title, description)
       VALUES
         ('Searching Algorithms', 'Techniques for locating a target value inside linear or ordered datasets.'),
         ('Sorting Algorithms', 'Algorithms that arrange elements into ascending order using different comparison and partitioning strategies.'),
         ('Core Data Structures', 'Fundamental in-memory structures for organizing and accessing collections of elements.')
       RETURNING topic_id, title`
    );

    const searchTopic = topicRes.rows.find((t) => t.title === 'Searching Algorithms');
    const sortTopic = topicRes.rows.find((t) => t.title === 'Sorting Algorithms');
    const dsTopic = topicRes.rows.find((t) => t.title === 'Core Data Structures');

    await client.query(
      `INSERT INTO data_structures (topic_id, name, description, complexity)
       VALUES
         ($1, 'Array', 'Contiguous indexed collection supporting O(1) random access by index.', 'Access: O(1) | Search: O(n) | Insert/Delete: O(n)'),
         ($1, 'Stack', 'Last-In, First-Out (LIFO) collection supporting push, pop, and peek operations.', 'Push: O(1) | Pop: O(1) | Peek: O(1) | Search: O(n)'),
         ($1, 'Queue', 'First-In, First-Out (FIFO) structure where elements are enqueued at the rear and dequeued from the front.', 'Enqueue: O(1) | Dequeue: O(1) | Peek: O(1) | Search: O(n)')`,
      [dsTopic.topic_id]
    );

    const algorithmsSeed = [
      {
        topicId: searchTopic.topic_id,
        name: 'Linear Search',
        category: 'SEARCHING',
        description: 'Checks each element sequentially from start to end until the target is found or the dataset ends.',
        complexity: 'Best: O(1) | Average: O(n) | Worst: O(n) | Space: O(1)',
        requirements: 'Works on any unsorted or sorted array.',
        useCase: 'Best for small or unsorted lists, or one-off lookups where paying the cost to sort first is not worthwhile.',
        pseudocode: [
          'for i from 0 to n - 1:',
          '  if arr[i] == target:',
          '    return i',
          'return -1',
        ].join('\n'),
      },
      {
        topicId: searchTopic.topic_id,
        name: 'Binary Search',
        category: 'SEARCHING',
        description: 'Repeatedly halves the search interval by comparing the target with the middle element.',
        complexity: 'Best: O(1) | Average: O(log n) | Worst: O(log n) | Space: O(1)',
        requirements: 'Dataset must be sorted in ascending order.',
        useCase: 'Ideal for large, already-sorted datasets (such as sorted IDs, phonebooks, or timestamps) needing fast O(log n) lookup.',
        pseudocode: [
          'low = 0, high = n - 1',
          'while low <= high:',
          '  mid = floor((low + high) / 2)',
          '  if arr[mid] == target: return mid',
          '  else if arr[mid] < target: low = mid + 1',
          '  else: high = mid - 1',
          'return -1',
        ].join('\n'),
      },
      {
        topicId: searchTopic.topic_id,
        name: 'Jump Search',
        category: 'SEARCHING',
        description: 'Jumps ahead by fixed blocks of size sqrt(n) and performs a linear scan inside the candidate block.',
        complexity: 'Best: O(1) | Average: O(sqrt(n)) | Worst: O(sqrt(n)) | Space: O(1)',
        requirements: 'Dataset must be sorted in ascending order.',
        useCase: 'Useful on sorted arrays when jumping backward is costly and you want fewer comparisons than Linear Search.',
        pseudocode: [
          'step = floor(sqrt(n)), prev = 0',
          'while arr[min(step, n) - 1] < target:',
          '  prev = step',
          '  step = step + floor(sqrt(n))',
          '  if prev >= n: return -1',
          'for i from prev to min(step, n) - 1:',
          '  if arr[i] == target: return i',
          'return -1',
        ].join('\n'),
      },
      {
        topicId: sortTopic.topic_id,
        name: 'Bubble Sort',
        category: 'SORTING',
        description: 'Repeatedly steps through the list, compares adjacent elements, and swaps them if they are out of order.',
        complexity: 'Best: O(n) | Average: O(n^2) | Worst: O(n^2) | Space: O(1)',
        requirements: 'Works on any numeric array.',
        useCase: 'Best suited for learning sorting mechanics or verifying small, nearly sorted lists using an early-exit pass.',
        pseudocode: [
          'for i from 0 to n - 2:',
          '  swapped = false',
          '  for j from 0 to n - i - 2:',
          '    if arr[j] > arr[j + 1]:',
          '      swap(arr[j], arr[j + 1])',
          '      swapped = true',
          '  if not swapped: break',
        ].join('\n'),
      },
      {
        topicId: sortTopic.topic_id,
        name: 'Selection Sort',
        category: 'SORTING',
        description: 'Finds the minimum element from the unsorted portion and places it at the beginning.',
        complexity: 'Best: O(n^2) | Average: O(n^2) | Worst: O(n^2) | Space: O(1)',
        requirements: 'Works on any numeric array.',
        useCase: 'Practical for very small arrays or when write/swap operations are expensive, since it makes at most n - 1 swaps.',
        pseudocode: [
          'for i from 0 to n - 2:',
          '  minIdx = i',
          '  for j from i + 1 to n - 1:',
          '    if arr[j] < arr[minIdx]:',
          '      minIdx = j',
          '  if minIdx != i:',
          '    swap(arr[i], arr[minIdx])',
        ].join('\n'),
      },
      {
        topicId: sortTopic.topic_id,
        name: 'Merge Sort',
        category: 'SORTING',
        description: 'Divides the dataset into halves, recursively sorts each half, and merges the sorted subarrays.',
        complexity: 'Best: O(n log n) | Average: O(n log n) | Worst: O(n log n) | Space: O(n)',
        requirements: 'Works on any numeric array.',
        useCase: 'Best when guaranteed O(n log n) worst-case performance and stable sorting (preserving equal-item order) are required.',
        pseudocode: [
          'function mergeSort(arr):',
          '  if len(arr) <= 1: return arr',
          '  mid = floor(len(arr) / 2)',
          '  left = mergeSort(arr[0 .. mid - 1])',
          '  right = mergeSort(arr[mid .. end])',
          '  return merge(left, right)',
        ].join('\n'),
      },
      {
        topicId: sortTopic.topic_id,
        name: 'Quick Sort',
        category: 'SORTING',
        description: 'Selects a pivot element and partitions smaller elements to the left and larger elements to the right.',
        complexity: 'Best: O(n log n) | Average: O(n log n) | Worst: O(n^2) | Space: O(log n)',
        requirements: 'Works on any numeric array.',
        useCase: 'Go-to general-purpose in-memory sort for large datasets where fast average O(n log n) speed and low memory matter.',
        pseudocode: [
          'function quickSort(arr, low, high):',
          '  if low < high:',
          '    pivotIdx = partition(arr, low, high)',
          '    quickSort(arr, low, pivotIdx - 1)',
          '    quickSort(arr, pivotIdx + 1, high)',
        ].join('\n'),
      },
    ];

    for (const alg of algorithmsSeed) {
      await client.query(
        `INSERT INTO algorithms (topic_id, name, category, description, complexity, requirements, use_case, pseudocode)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          alg.topicId,
          alg.name,
          alg.category,
          alg.description,
          alg.complexity,
          alg.requirements,
          alg.useCase,
          alg.pseudocode,
        ]
      );
    }

    const advQuizRes = await client.query(
      `INSERT INTO quizzes (topic_id, mode, classroom_id, title, max_points, grading_policy)
       VALUES
         ($1, 'adventure', NULL, 'Searching Fundamentals Quiz', 100, 'best'),
         ($2, 'adventure', NULL, 'Sorting Efficiency Quiz', 100, 'best')
       RETURNING quiz_id, title`,
      [searchTopic.topic_id, sortTopic.topic_id]
    );

    const searchQuiz = advQuizRes.rows[0];
    const sortQuiz = advQuizRes.rows[1];

    await client.query(
      `INSERT INTO questions (quiz_id, question_text, options_json, correct_answer)
       VALUES
         ($1, 'What condition must a dataset satisfy before running Binary Search?', $3, 'Sorted in ascending order'),
         ($1, 'What is the worst-case time complexity of Linear Search?', $4, 'O(n)'),
         ($1, 'What is the worst-case time complexity of Binary Search?', $5, 'O(log n)'),
         ($2, 'Which sorting algorithm divides the array into halves and merges them back in order?', $6, 'Merge Sort'),
         ($2, 'What is the worst-case time complexity of Bubble Sort?', $7, 'O(n^2)'),
         ($2, 'Which sorting algorithm partitions elements around a pivot?', $8, 'Quick Sort')`,
      [
        searchQuiz.quiz_id,
        sortQuiz.quiz_id,
        JSON.stringify(['Sorted in ascending order', 'Contains only even numbers', 'Size must be a power of 2', 'Reverse sorted']),
        JSON.stringify(['O(1)', 'O(log n)', 'O(n)', 'O(n^2)']),
        JSON.stringify(['O(1)', 'O(log n)', 'O(n)', 'O(n log n)']),
        JSON.stringify(['Bubble Sort', 'Selection Sort', 'Merge Sort', 'Insertion Sort']),
        JSON.stringify(['O(n)', 'O(n log n)', 'O(n^2)', 'O(log n)']),
        JSON.stringify(['Quick Sort', 'Bubble Sort', 'Merge Sort', 'Selection Sort']),
      ]
    );

    await client.query(
      `INSERT INTO games (classroom_id, topic_id, mode, title, game_type, algorithm_name, dataset_json, target_value, prompt_text, points_reward, max_points, grading_policy)
       VALUES
         (
           NULL, $1, 'adventure',
           'Binary Search Next-Step',
           'PREDICT_NEXT_STEP',
           'Binary Search',
           '[5, 15, 25, 35, 45, 55, 65]',
           15,
           'Binary Search checked mid=35 and saw 15 < 35. Which element will Binary Search inspect next?',
           40, 100, 'best'
         ),
         (
           NULL, $2, 'adventure',
           'Array Swap Challenge',
           'SORT_BUILDER',
           'Selection Sort',
           '[42, 17, 8, 29, 11]',
           NULL,
           'Sort the array into ascending order using as few swaps as possible.',
           50, 100, 'best'
         ),
         (
           NULL, $2, 'adventure',
           '60,000-Item Speed Challenge',
           'COMPLEXITY_ARENA',
           'Quick Sort',
           '[60000]',
           30,
           'Sort 60,000 items in under 30 ms.',
           65, 100, 'best'
         )`,
      [searchTopic.topic_id, sortTopic.topic_id]
    );

    if (!isCleanMode) {
      const studentHash = await bcrypt.hash('student123', 10);
      const studentRes = await client.query(
        `INSERT INTO users (name, username, password_hash, role, is_active, adventure_points, classroom_points)
         VALUES ('Vince Patrick Bobo', 'vpbobo', $1, 'STUDENT', TRUE, 50, 0)
         RETURNING user_id`,
        [studentHash]
      );
      const student = studentRes.rows[0];

      await client.query(
        `INSERT INTO progress (user_id, topic_id, status, points)
         VALUES
           ($1, $2, 'IN_PROGRESS', 50),
           ($1, $3, 'NOT_STARTED', 0),
           ($1, $4, 'NOT_STARTED', 0)`,
        [student.user_id, searchTopic.topic_id, sortTopic.topic_id, dsTopic.topic_id]
      );

      await client.query(
        `INSERT INTO adventure_badges (user_id, badge_code, badge_title, badge_desc)
         VALUES ($1, 'FIRST_STEP', 'First Steps', 'Started practicing in DSA Adventure.')`,
        [student.user_id]
      );

      const classRes = await client.query(
        `INSERT INTO classrooms (instructor_id, title, section, join_code, description, mission_weight, quiz_weight)
         VALUES ($1, 'CS 201: Data Structures & Algorithms', 'BSCS 2-A', 'DSA-2026', 'Data structures and algorithms lab section for graded challenges and quizzes.', 50, 50)
         RETURNING classroom_id`,
        [admin.user_id]
      );
      const classroomId = classRes.rows[0].classroom_id;

      await client.query(
        `INSERT INTO class_enrollments (classroom_id, user_id, classroom_points) VALUES ($1, $2, 0)`,
        [classroomId, student.user_id]
      );

      await client.query(
        `INSERT INTO games (classroom_id, topic_id, mode, title, game_type, algorithm_name, dataset_json, target_value, prompt_text, points_reward, max_points, grading_policy)
         VALUES
           (
             $1, $2, 'classroom',
             'Lab 1: Binary Search Next-Step',
             'PREDICT_NEXT_STEP',
             'Binary Search',
             '[10, 20, 30, 40, 50, 60, 70]',
             50,
             'Binary Search checked mid=40 and saw 50 > 40. Which element will Binary Search inspect next?',
             50, 100, 'best'
           ),
           (
             $1, $3, 'classroom',
             'Lab 2: Array Swap Puzzle',
             'SORT_BUILDER',
             'Bubble Sort',
             '[34, 12, 25, 9, 18]',
             NULL,
             'Swap elements until the array is sorted in ascending order.',
             60, 100, 'best'
           ),
           (
             $1, $3, 'classroom',
             'Lab 3: 50,000-Item Speed Benchmark',
             'COMPLEXITY_ARENA',
             'Merge Sort',
             '[50000]',
             25,
             'Sort 50,000 random integers in under 25 ms.',
             75, 100, 'best'
           )`,
        [classroomId, searchTopic.topic_id, sortTopic.topic_id]
      );

      const courseQuizRes = await client.query(
        `INSERT INTO quizzes (topic_id, mode, classroom_id, title, max_points, grading_policy)
         VALUES ($1, 'classroom', $2, 'Module 1 Quiz: Search & Sort', 100, 'best')
         RETURNING quiz_id`,
        [searchTopic.topic_id, classroomId]
      );
      const courseQuizId = courseQuizRes.rows[0].quiz_id;

      await client.query(
        `INSERT INTO questions (quiz_id, question_text, options_json, correct_answer)
         VALUES
           ($1, 'Which algorithm guarantees O(n log n) worst-case time complexity?', $2, 'Merge Sort'),
           ($1, 'How many comparisons does Binary Search need at most on 64 sorted elements?', $3, '7'),
           ($1, 'Which data structure follows Last-In, First-Out (LIFO) ordering?', $4, 'Stack')`,
        [
          courseQuizId,
          JSON.stringify(['Bubble Sort', 'Quick Sort', 'Merge Sort', 'Selection Sort']),
          JSON.stringify(['6', '7', '32', '64']),
          JSON.stringify(['Array', 'Queue', 'Stack', 'Graph']),
        ]
      );
    }

    await client.query('COMMIT');
    console.log(
      isCleanMode
        ? 'DSA Adventure initialized in clean mode (curriculum and admin ready).'
        : 'DSA Adventure database initialized and seeded.'
    );
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Database initialization failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

initDatabase();
