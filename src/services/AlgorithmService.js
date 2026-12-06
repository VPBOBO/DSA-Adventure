class AlgorithmService {
  static isSortedAscending(arr) {
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] < arr[i - 1]) return false;
    }
    return true;
  }

  static validateRequirements(algorithmName, dataset) {
    if (!Array.isArray(dataset) || dataset.length === 0) {
      throw Object.assign(new Error('Dataset cannot be empty.'), { status: 400 });
    }
    const orderedAlgorithms = [
      'Binary Search',
      'Jump Search',
      'Interpolation Search',
      'Exponential Search',
      'Fibonacci Search',
    ];
    if (orderedAlgorithms.includes(algorithmName) && !this.isSortedAscending(dataset)) {
      throw Object.assign(
        new Error(`${algorithmName} requires a dataset sorted in ascending order.`),
        { status: 400 }
      );
    }
  }

  static runVisualization(algorithmName, dataset, target = null) {
    if (dataset.length > 1000) {
      throw Object.assign(
        new Error('Visualization Mode supports up to 1,000 elements. Use Performance Analysis Mode for larger datasets.'),
        { status: 400 }
      );
    }
    this.validateRequirements(algorithmName, dataset);

    switch (algorithmName) {
      case 'Linear Search':
        return this._visualizeLinearSearch([...dataset], Number(target));
      case 'Binary Search':
        return this._visualizeBinarySearch([...dataset], Number(target));
      case 'Jump Search':
        return this._visualizeJumpSearch([...dataset], Number(target));
      case 'Bubble Sort':
        return this._visualizeBubbleSort([...dataset]);
      case 'Selection Sort':
        return this._visualizeSelectionSort([...dataset]);
      case 'Merge Sort':
        return this._visualizeMergeSort([...dataset]);
      case 'Quick Sort':
        return this._visualizeQuickSort([...dataset]);
      default:
        throw Object.assign(new Error(`Visualization is not supported for "${algorithmName}".`), { status: 400 });
    }
  }

  static _visualizeLinearSearch(arr, target) {
    if (Number.isNaN(target)) throw Object.assign(new Error('A valid numeric target is required.'), { status: 400 });
    const steps = [];
    let comparisons = 0;

    for (let i = 0; i < arr.length; i++) {
      comparisons++;
      const found = arr[i] === target;
      steps.push({
        array: [...arr],
        activeIndices: [i],
        foundIndex: found ? i : -1,
        message: found
          ? `Index ${i}: ${arr[i]} == ${target}. Target found!`
          : `Index ${i}: ${arr[i]} != ${target}. Move to next element.`,
      });
      if (found) {
        return { algorithm: 'Linear Search', mode: 'VISUALIZATION', found: true, foundIndex: i, comparisons, steps };
      }
    }

    steps.push({
      array: [...arr],
      activeIndices: [],
      foundIndex: -1,
      message: `Reached end of array. Target ${target} was not found.`,
    });
    return { algorithm: 'Linear Search', mode: 'VISUALIZATION', found: false, foundIndex: -1, comparisons, steps };
  }

  static _visualizeBinarySearch(arr, target) {
    if (Number.isNaN(target)) throw Object.assign(new Error('A valid numeric target is required.'), { status: 400 });
    const steps = [];
    let low = 0;
    let high = arr.length - 1;
    let comparisons = 0;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      comparisons++;

      if (arr[mid] === target) {
        steps.push({
          array: [...arr],
          activeIndices: [mid],
          foundIndex: mid,
          message: `Range [${low}..${high}], mid=${mid} (${arr[mid]}): Matches target ${target}!`,
        });
        return { algorithm: 'Binary Search', mode: 'VISUALIZATION', found: true, foundIndex: mid, comparisons, steps };
      } else if (arr[mid] < target) {
        steps.push({
          array: [...arr],
          activeIndices: [mid],
          foundIndex: -1,
          message: `Range [${low}..${high}], mid=${mid} (${arr[mid]} < ${target}): Discard left half.`,
        });
        low = mid + 1;
      } else {
        steps.push({
          array: [...arr],
          activeIndices: [mid],
          foundIndex: -1,
          message: `Range [${low}..${high}], mid=${mid} (${arr[mid]} > ${target}): Discard right half.`,
        });
        high = mid - 1;
      }
    }

    steps.push({
      array: [...arr],
      activeIndices: [],
      foundIndex: -1,
      message: `Search range exhausted. Target ${target} was not found.`,
    });
    return { algorithm: 'Binary Search', mode: 'VISUALIZATION', found: false, foundIndex: -1, comparisons, steps };
  }

  static _visualizeJumpSearch(arr, target) {
    if (Number.isNaN(target)) throw Object.assign(new Error('A valid numeric target is required.'), { status: 400 });
    const steps = [];
    const n = arr.length;
    const stepSize = Math.max(1, Math.floor(Math.sqrt(n)));
    let prev = 0;
    let curr = stepSize;
    let comparisons = 0;

    while (prev < n && arr[Math.min(curr, n) - 1] < target) {
      const checkIdx = Math.min(curr, n) - 1;
      comparisons++;
      steps.push({
        array: [...arr],
        activeIndices: [checkIdx],
        foundIndex: -1,
        message: `Jump block end index ${checkIdx} (${arr[checkIdx]} < ${target}): Jump forward by ${stepSize}.`,
      });
      prev = curr;
      curr += stepSize;
      if (prev >= n) {
        steps.push({ array: [...arr], activeIndices: [], foundIndex: -1, message: `Target ${target} exceeds dataset range.` });
        return { algorithm: 'Jump Search', mode: 'VISUALIZATION', found: false, foundIndex: -1, comparisons, steps };
      }
    }

    const endBlock = Math.min(curr, n);
    for (let i = prev; i < endBlock; i++) {
      comparisons++;
      const found = arr[i] === target;
      steps.push({
        array: [...arr],
        activeIndices: [i],
        foundIndex: found ? i : -1,
        message: found
          ? `Linear block scan index ${i}: ${arr[i]} == ${target}. Found!`
          : `Linear block scan index ${i}: ${arr[i]} != ${target}.`,
      });
      if (found) {
        return { algorithm: 'Jump Search', mode: 'VISUALIZATION', found: true, foundIndex: i, comparisons, steps };
      }
    }

    steps.push({ array: [...arr], activeIndices: [], foundIndex: -1, message: `Target ${target} not found in block.` });
    return { algorithm: 'Jump Search', mode: 'VISUALIZATION', found: false, foundIndex: -1, comparisons, steps };
  }

  static _visualizeBubbleSort(arr) {
    const steps = [];
    let comparisons = 0;
    let swaps = 0;
    const n = arr.length;

    steps.push({ array: [...arr], activeIndices: [], message: 'Initial unsorted array.' });

    for (let i = 0; i < n - 1; i++) {
      let swappedInPass = false;
      for (let j = 0; j < n - i - 1; j++) {
        comparisons++;
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          swaps++;
          swappedInPass = true;
          steps.push({
            array: [...arr],
            activeIndices: [j, j + 1],
            message: `Swapped index ${j} and ${j + 1} (${arr[j]} <-> ${arr[j + 1]}).`,
          });
        } else {
          steps.push({
            array: [...arr],
            activeIndices: [j, j + 1],
            message: `Compared index ${j} (${arr[j]}) and ${j + 1} (${arr[j + 1]}): In order.`,
          });
        }
      }
      if (!swappedInPass) break;
    }

    steps.push({ array: [...arr], activeIndices: [], message: 'Bubble Sort complete!' });
    return { algorithm: 'Bubble Sort', mode: 'VISUALIZATION', sortedArray: arr, comparisons, swaps, steps };
  }

  static _visualizeSelectionSort(arr) {
    const steps = [];
    let comparisons = 0;
    let swaps = 0;
    const n = arr.length;

    steps.push({ array: [...arr], activeIndices: [], message: 'Initial array ready for Selection Sort.' });

    for (let i = 0; i < n - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < n; j++) {
        comparisons++;
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        swaps++;
        steps.push({
          array: [...arr],
          activeIndices: [i, minIdx],
          message: `Selected minimum ${arr[i]} and placed it at index ${i}.`,
        });
      } else {
        steps.push({
          array: [...arr],
          activeIndices: [i],
          message: `Index ${i} (${arr[i]}) is already the minimum of remaining elements.`,
        });
      }
    }

    steps.push({ array: [...arr], activeIndices: [], message: 'Selection Sort complete!' });
    return { algorithm: 'Selection Sort', mode: 'VISUALIZATION', sortedArray: arr, comparisons, swaps, steps };
  }

  static _visualizeMergeSort(arr) {
    const steps = [];
    let comparisons = 0;
    let movements = 0;

    steps.push({ array: [...arr], activeIndices: [], message: 'Initial array ready for Merge Sort.' });

    function mergeSortRange(left, right) {
      if (left >= right) return;
      const mid = Math.floor((left + right) / 2);
      mergeSortRange(left, mid);
      mergeSortRange(mid + 1, right);
      merge(left, mid, right);
    }

    function merge(left, mid, right) {
      const leftPart = arr.slice(left, mid + 1);
      const rightPart = arr.slice(mid + 1, right + 1);
      let i = 0;
      let j = 0;
      let k = left;

      while (i < leftPart.length && j < rightPart.length) {
        comparisons++;
        if (leftPart[i] <= rightPart[j]) {
          arr[k] = leftPart[i++];
        } else {
          arr[k] = rightPart[j++];
        }
        movements++;
        steps.push({
          array: [...arr],
          activeIndices: [k],
          message: `Merged value ${arr[k]} into position ${k} (range [${left}..${right}]).`,
        });
        k++;
      }

      while (i < leftPart.length) {
        arr[k] = leftPart[i++];
        movements++;
        steps.push({ array: [...arr], activeIndices: [k], message: `Copied remaining left value ${arr[k]} to ${k}.` });
        k++;
      }

      while (j < rightPart.length) {
        arr[k] = rightPart[j++];
        movements++;
        steps.push({ array: [...arr], activeIndices: [k], message: `Copied remaining right value ${arr[k]} to ${k}.` });
        k++;
      }
    }

    mergeSortRange(0, arr.length - 1);
    steps.push({ array: [...arr], activeIndices: [], message: 'Merge Sort complete!' });
    return { algorithm: 'Merge Sort', mode: 'VISUALIZATION', sortedArray: arr, comparisons, movements, steps };
  }

  static _visualizeQuickSort(arr) {
    const steps = [];
    let comparisons = 0;
    let swaps = 0;

    steps.push({ array: [...arr], activeIndices: [], message: 'Initial array ready for Quick Sort.' });

    function quickSort(low, high) {
      if (low >= high) return;
      const pIdx = partition(low, high);
      quickSort(low, pIdx - 1);
      quickSort(pIdx + 1, high);
    }

    function partition(low, high) {
      const pivot = arr[high];
      let i = low;
      for (let j = low; j < high; j++) {
        comparisons++;
        if (arr[j] < pivot) {
          [arr[i], arr[j]] = [arr[j], arr[i]];
          swaps++;
          steps.push({
            array: [...arr],
            activeIndices: [i, j, high],
            message: `Pivot ${pivot}: moved ${arr[i]} left to index ${i}.`,
          });
          i++;
        }
      }
      [arr[i], arr[high]] = [arr[high], arr[i]];
      swaps++;
      steps.push({
        array: [...arr],
        activeIndices: [i],
        message: `Placed pivot ${pivot} in its final sorted position ${i}.`,
      });
      return i;
    }

    quickSort(0, arr.length - 1);
    steps.push({ array: [...arr], activeIndices: [], message: 'Quick Sort complete!' });
    return { algorithm: 'Quick Sort', mode: 'VISUALIZATION', sortedArray: arr, comparisons, swaps, steps };
  }

  static runPerformanceTest(algorithmName, dataset, target = null) {
    this.validateRequirements(algorithmName, dataset);
    const copy = [...dataset];

    switch (algorithmName) {
      case 'Linear Search':
        return this._perfLinearSearch(copy, Number(target));
      case 'Binary Search':
        return this._perfBinarySearch(copy, Number(target));
      case 'Jump Search':
        return this._perfJumpSearch(copy, Number(target));
      case 'Bubble Sort':
        return this._perfBubbleSort(copy);
      case 'Selection Sort':
        return this._perfSelectionSort(copy);
      case 'Merge Sort':
        return this._perfMergeSort(copy);
      case 'Quick Sort':
        return this._perfQuickSort(copy);
      default:
        throw Object.assign(new Error(`Performance test not supported for "${algorithmName}".`), { status: 400 });
    }
  }

  static compareAlgorithms(algorithmNames, dataset, target = null) {
    if (!Array.isArray(algorithmNames) || algorithmNames.length === 0) {
      throw Object.assign(new Error('Select at least one algorithm to run.'), { status: 400 });
    }
    return algorithmNames.map((name) => this.runPerformanceTest(name, dataset, target));
  }

  static _perfLinearSearch(arr, target) {
    if (Number.isNaN(target)) throw Object.assign(new Error('A valid numeric target is required.'), { status: 400 });
    let comparisons = 0;
    let examinedElements = 0;
    let foundIndex = -1;

    const start = process.hrtime.bigint();
    for (let i = 0; i < arr.length; i++) {
      examinedElements++;
      comparisons++;
      if (arr[i] === target) {
        foundIndex = i;
        break;
      }
    }
    const end = process.hrtime.bigint();
    return {
      algorithm: 'Linear Search',
      category: 'SEARCHING',
      datasetSize: arr.length,
      result: foundIndex !== -1 ? `Found at index ${foundIndex}` : 'Not Found',
      executionTimeMs: Number((Number(end - start) / 1e6).toFixed(4)),
      metrics: { comparisons, examinedElements },
    };
  }

  static _perfBinarySearch(arr, target) {
    if (Number.isNaN(target)) throw Object.assign(new Error('A valid numeric target is required.'), { status: 400 });
    let low = 0;
    let high = arr.length - 1;
    let comparisons = 0;
    let iterations = 0;
    let foundIndex = -1;

    const start = process.hrtime.bigint();
    while (low <= high) {
      iterations++;
      const mid = Math.floor((low + high) / 2);
      comparisons++;
      if (arr[mid] === target) {
        foundIndex = mid;
        break;
      } else if (arr[mid] < target) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const end = process.hrtime.bigint();
    return {
      algorithm: 'Binary Search',
      category: 'SEARCHING',
      datasetSize: arr.length,
      result: foundIndex !== -1 ? `Found at index ${foundIndex}` : 'Not Found',
      executionTimeMs: Number((Number(end - start) / 1e6).toFixed(4)),
      metrics: { comparisons, iterations },
    };
  }

  static _perfJumpSearch(arr, target) {
    if (Number.isNaN(target)) throw Object.assign(new Error('A valid numeric target is required.'), { status: 400 });
    const n = arr.length;
    const step = Math.floor(Math.sqrt(n));
    let prev = 0;
    let curr = step;
    let comparisons = 0;
    let foundIndex = -1;

    const start = process.hrtime.bigint();
    while (prev < n && arr[Math.min(curr, n) - 1] < target) {
      comparisons++;
      prev = curr;
      curr += step;
    }
    const limit = Math.min(curr, n);
    for (let i = prev; i < limit; i++) {
      comparisons++;
      if (arr[i] === target) {
        foundIndex = i;
        break;
      }
    }
    const end = process.hrtime.bigint();
    return {
      algorithm: 'Jump Search',
      category: 'SEARCHING',
      datasetSize: n,
      result: foundIndex !== -1 ? `Found at index ${foundIndex}` : 'Not Found',
      executionTimeMs: Number((Number(end - start) / 1e6).toFixed(4)),
      metrics: { comparisons, blockSize: step },
    };
  }

  static _perfBubbleSort(arr) {
    if (arr.length > 25000) {
      throw Object.assign(
        new Error('Bubble Sort (O(n^2)) is capped at 25,000 elements in Performance Mode to prevent freeze.'),
        { status: 400 }
      );
    }
    let comparisons = 0;
    let swaps = 0;
    const n = arr.length;

    const start = process.hrtime.bigint();
    for (let i = 0; i < n - 1; i++) {
      let swapped = false;
      for (let j = 0; j < n - i - 1; j++) {
        comparisons++;
        if (arr[j] > arr[j + 1]) {
          const tmp = arr[j];
          arr[j] = arr[j + 1];
          arr[j + 1] = tmp;
          swaps++;
          swapped = true;
        }
      }
      if (!swapped) break;
    }
    const end = process.hrtime.bigint();
    return {
      algorithm: 'Bubble Sort',
      category: 'SORTING',
      datasetSize: arr.length,
      result: 'Sorted Ascending',
      executionTimeMs: Number((Number(end - start) / 1e6).toFixed(4)),
      metrics: { comparisons, swaps },
    };
  }

  static _perfSelectionSort(arr) {
    if (arr.length > 25000) {
      throw Object.assign(
        new Error('Selection Sort (O(n^2)) is capped at 25,000 elements in Performance Mode to prevent freeze.'),
        { status: 400 }
      );
    }
    let comparisons = 0;
    let swaps = 0;
    const n = arr.length;

    const start = process.hrtime.bigint();
    for (let i = 0; i < n - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < n; j++) {
        comparisons++;
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        const tmp = arr[i];
        arr[i] = arr[minIdx];
        arr[minIdx] = tmp;
        swaps++;
      }
    }
    const end = process.hrtime.bigint();
    return {
      algorithm: 'Selection Sort',
      category: 'SORTING',
      datasetSize: arr.length,
      result: 'Sorted Ascending',
      executionTimeMs: Number((Number(end - start) / 1e6).toFixed(4)),
      metrics: { comparisons, swaps },
    };
  }

  static _perfMergeSort(arr) {
    let comparisons = 0;
    let movements = 0;

    function sort(sub) {
      if (sub.length <= 1) return sub;
      const mid = Math.floor(sub.length / 2);
      return merge(sort(sub.slice(0, mid)), sort(sub.slice(mid)));
    }

    function merge(left, right) {
      const merged = new Array(left.length + right.length);
      let i = 0;
      let j = 0;
      let k = 0;
      while (i < left.length && j < right.length) {
        comparisons++;
        merged[k++] = left[i] <= right[j] ? left[i++] : right[j++];
        movements++;
      }
      while (i < left.length) {
        merged[k++] = left[i++];
        movements++;
      }
      while (j < right.length) {
        merged[k++] = right[j++];
        movements++;
      }
      return merged;
    }

    const start = process.hrtime.bigint();
    sort(arr);
    const end = process.hrtime.bigint();
    return {
      algorithm: 'Merge Sort',
      category: 'SORTING',
      datasetSize: arr.length,
      result: 'Sorted Ascending',
      executionTimeMs: Number((Number(end - start) / 1e6).toFixed(4)),
      metrics: { comparisons, elementMovements: movements },
    };
  }

  static _perfQuickSort(arr) {
    let comparisons = 0;
    let swaps = 0;

    const stack = [[0, arr.length - 1]];
    const start = process.hrtime.bigint();

    while (stack.length > 0) {
      const [low, high] = stack.pop();
      if (low >= high) continue;

      const mid = Math.floor((low + high) / 2);
      const pivot = arr[mid];
      [arr[mid], arr[high]] = [arr[high], arr[mid]];
      swaps++;

      let i = low;
      for (let j = low; j < high; j++) {
        comparisons++;
        if (arr[j] < pivot) {
          [arr[i], arr[j]] = [arr[j], arr[i]];
          swaps++;
          i++;
        }
      }
      [arr[i], arr[high]] = [arr[high], arr[i]];
      swaps++;

      stack.push([low, i - 1]);
      stack.push([i + 1, high]);
    }

    const end = process.hrtime.bigint();
    return {
      algorithm: 'Quick Sort',
      category: 'SORTING',
      datasetSize: arr.length,
      result: 'Sorted Ascending',
      executionTimeMs: Number((Number(end - start) / 1e6).toFixed(4)),
      metrics: { comparisons, swaps },
    };
  }
}

module.exports = AlgorithmService;
