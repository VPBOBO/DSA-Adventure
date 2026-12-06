const DatasetService = require('../services/DatasetService');
const AlgorithmService = require('../services/AlgorithmService');
const ProgressService = require('../services/ProgressService');

exports.generateDataset = (req, res, next) => {
  try {
    const { type = 'random', size = 15, min = 1, max = 100, manualInput = '' } = req.body;
    let dataset;

    switch (type) {
      case 'random':
        dataset = DatasetService.generateRandomData(size, min, max);
        break;
      case 'sorted':
        dataset = DatasetService.generateSortedData(size, min, max);
        break;
      case 'reverse':
        dataset = DatasetService.generateReverseSortedData(size, min, max);
        break;
      case 'duplicates':
      case 'duplicate':
        dataset = DatasetService.generateDuplicateData(size, min, max);
        break;
      case 'manual':
        dataset = DatasetService.parseManualData(manualInput);
        break;
      default:
        return res.status(400).json({ error: 'Unknown dataset type.' });
    }

    res.json({ type, size: dataset.length, dataset });
  } catch (err) {
    next(err);
  }
};

exports.runVisualization = async (req, res, next) => {
  try {
    const { algorithmName, dataset, target, topicId } = req.body;
    const output = AlgorithmService.runVisualization(algorithmName, dataset, target);

    if (req.user && req.user.role === 'STUDENT') {
      await ProgressService.awardAdventurePoints(
        req.user.userId,
        10,
        topicId ? Number(topicId) : null,
        topicId ? 'IN_PROGRESS' : null
      );
      await ProgressService.awardBadge(
        req.user.userId,
        'LAB_EXPLORER',
        'Lab Visualizer',
        'Ran a step-by-step algorithm trace in the Algorithm Lab.'
      );
    }

    res.json(output);
  } catch (err) {
    next(err);
  }
};

exports.runPerformance = (req, res, next) => {
  try {
    const { algorithms, dataset, target } = req.body;
    const results = AlgorithmService.compareAlgorithms(algorithms, dataset, target);
    res.json({ results });
  } catch (err) {
    next(err);
  }
};
