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

    let pointsAwarded = 0;
    let progressSummary = null;

    if (req.user && req.user.role === 'STUDENT') {
      const algoSlug = String(output.algorithm || algorithmName)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const badgeCode = `LAB_VIZ_${algoSlug}`;

      const newlyEarnedBadge = await ProgressService.awardBadge(
        req.user.userId,
        badgeCode,
        `Lab Trace: ${output.algorithm}`,
        `Visualized ${output.algorithm} step-by-step in the Algorithm Lab.`
      );

      if (newlyEarnedBadge) {
        pointsAwarded = 10;
        const parsedTopicId = topicId ? Number(topicId) : null;
        const validTopicId = Number.isInteger(parsedTopicId) && parsedTopicId > 0 ? parsedTopicId : null;
        await ProgressService.awardAdventurePoints(
          req.user.userId,
          pointsAwarded,
          validTopicId,
          validTopicId ? 'IN_PROGRESS' : null
        );
      }

      progressSummary = await ProgressService.getStudentSummary(req.user.userId);
    }

    res.json({
      ...output,
      pointsAwarded,
      progressSummary,
    });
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
