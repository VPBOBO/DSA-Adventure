class DatasetService {
  static validateSize(size, maxLimit = 100000) {
    const n = Number(size);
    if (!Number.isInteger(n) || n < 1 || n > maxLimit) {
      throw Object.assign(
        new Error(`Dataset size must be an integer between 1 and ${maxLimit.toLocaleString()}.`),
        { status: 400 }
      );
    }
    return n;
  }

  static generateRandomData(size, min = 1, max = 100) {
    const n = this.validateSize(size);
    const low = Number(min);
    const high = Number(max);
    if (Number.isNaN(low) || Number.isNaN(high) || low > high) {
      throw Object.assign(new Error('Minimum value must be less than or equal to maximum value.'), { status: 400 });
    }
    const arr = new Array(n);
    for (let i = 0; i < n; i++) {
      arr[i] = Math.floor(Math.random() * (high - low + 1)) + low;
    }
    return arr;
  }

  static generateSortedData(size, min = 1, max = 1000) {
    const arr = this.generateRandomData(size, min, max);
    arr.sort((a, b) => a - b);
    return arr;
  }

  static generateReverseSortedData(size, min = 1, max = 1000) {
    const arr = this.generateSortedData(size, min, max);
    arr.reverse();
    return arr;
  }

  static generateDuplicateData(size, min = 1, max = 10) {
    return this.generateRandomData(size, min, max);
  }

  static parseManualData(rawInput) {
    if (Array.isArray(rawInput)) {
      const nums = rawInput.map(Number);
      if (nums.length === 0 || nums.some((x) => Number.isNaN(x))) {
        throw Object.assign(new Error('Manual dataset must contain valid numbers.'), { status: 400 });
      }
      return nums;
    }
    if (typeof rawInput !== 'string' || !rawInput.trim()) {
      throw Object.assign(new Error('Please provide comma-separated numbers for manual dataset.'), { status: 400 });
    }
    const nums = rawInput
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (nums.length === 0 || nums.some((x) => Number.isNaN(x))) {
      throw Object.assign(new Error('Manual dataset must contain only valid numeric values.'), { status: 400 });
    }
    return nums;
  }
}

module.exports = DatasetService;
