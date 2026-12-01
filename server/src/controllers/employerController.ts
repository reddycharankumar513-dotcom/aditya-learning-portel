import { Request, Response } from 'express';
import { Company } from '../models/Company.js';
import { Opportunity } from '../models/Opportunity.js';
import { CareerApplication } from '../models/CareerApplication.js';
import { User } from '../models/User.js';
import { getAuthUserId, escapeRegex } from '../utils/requestHelpers.js';

const EMPLOYER_PIPELINE_STATUSES = ['applied', 'assessment', 'interview', 'shortlisted', 'offered', 'rejected'] as const;

export const getEmployerProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getAuthUserId(req);
    let company = await Company.findOne({ user: userId });

    if (!company) {
      const user = await User.findById(userId);
      company = await Company.create({
        user: userId,
        companyName: 'NexGen Technology Labs',
        businessEmail: user?.email || 'hiring@nexgen.io',
        website: 'https://nexgen.io',
        industry: 'Cloud Infrastructure & Enterprise AI',
        description: 'Building high-throughput cloud developer tools and microservices platforms.',
        recruiterName: user?.name || 'Technical Recruiter',
        designation: 'Head of Technical Recruiting',
        isVerified: true,
      });
    }

    res.json({
      success: true,
      company,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error retrieving employer profile', error: error.message });
  }
};

export const updateEmployerProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getAuthUserId(req);
    const { companyName, businessEmail, website, industry, description, recruiterName, designation } = req.body;

    let company = await Company.findOne({ user: userId });
    if (!company) {
      company = new Company({ user: userId });
    }

    if (companyName) company.companyName = companyName;
    if (businessEmail) company.businessEmail = businessEmail;
    if (website) company.website = website;
    if (industry) company.industry = industry;
    if (description !== undefined) company.description = description;
    if (recruiterName) company.recruiterName = recruiterName;
    if (designation) company.designation = designation;

    await company.save();

    res.json({
      success: true,
      message: 'Company profile updated successfully.',
      company,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error updating employer profile', error: error.message });
  }
};

export const getEmployerDashboard = async (req: Request, res: Response): Promise<void> => {
  try {
    const [activeJobsCount, totalApplications, recentApplications, statusBuckets] = await Promise.all([
      Opportunity.countDocuments(),
      CareerApplication.countDocuments(),
      CareerApplication.find()
        .populate('opportunity user', 'title company name careerReadinessScore skills')
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
      CareerApplication.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const statusMap = new Map<string, number>(statusBuckets.map((b: any) => [b._id, b.count]));
    const pipelineCounts = {
      newApplicant: statusMap.get('applied') || 0,
      underReview: statusMap.get('assessment') || 0,
      interviewScheduled: statusMap.get('interview') || 0,
      shortlisted: statusMap.get('shortlisted') || 0,
      hired: statusMap.get('offered') || 0,
    };

    res.json({
      success: true,
      stats: {
        activeJobs: activeJobsCount,
        totalApplicants: totalApplications,
        pipelineCounts,
      },
      recentApplications,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching employer dashboard stats', error: error.message });
  }
};

export const createJobListing = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getAuthUserId(req);
    const {
      title,
      company = 'NexGen Technology Labs',
      category = 'Full-time',
      workMode = 'Remote',
      location = 'India / Remote',
      experienceLevel = 'Fresher / Entry',
      description,
      requiredSkills,
      compensation = '₹12,00,000 - ₹16,00,000 / year',
    } = req.body;

    if (!title || !description || !requiredSkills || requiredSkills.length === 0) {
      res.status(400).json({ message: 'Please provide title, description, and required skills.' });
      return;
    }

    const opportunity = await Opportunity.create({
      title,
      company,
      category,
      workMode,
      location,
      experienceLevel,
      description,
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : requiredSkills.split(',').map((s: string) => s.trim()),
      compensation,
      isVerified: true,
      postedByEmployer: userId,
    });

    res.status(201).json({
      success: true,
      message: 'Job posting published successfully!',
      opportunity,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error creating job listing', error: error.message });
  }
};

export const getEmployerJobs = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getAuthUserId(req);
    const isAdmin = (req as any).user?.role === 'admin';
    const filter = isAdmin || !userId ? {} : { postedByEmployer: userId };
    const jobs = await Opportunity.find(filter).sort({ createdAt: -1 }).lean();

    res.json({
      success: true,
      jobs,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching jobs', error: error.message });
  }
};

export const discoverTalent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { skill, role, minScore } = req.query;

    const query: any = {
      role: 'student',
      consentShareProfile: true,
      isSuspended: { $ne: true },
    };
    if (minScore) {
      const parsedMinScore = parseInt(minScore as string, 10);
      if (!isNaN(parsedMinScore)) {
        query.careerReadinessScore = { $gte: Math.max(0, Math.min(100, parsedMinScore)) };
      }
    }
    if (role && role !== 'All' && typeof role === 'string') {
      query.preferredRoles = { $in: [new RegExp(escapeRegex(role.trim()), 'i')] };
    }

    const candidates = await User.find(query)
      .select('name college degree department graduationYear skills preferredRoles careerReadinessScore readinessBreakdown github linkedin portfolio')
      .sort({ careerReadinessScore: -1 })
      .limit(20)
      .lean();

    // Filter by skill if requested
    let filtered = candidates;
    if (skill && typeof skill === 'string' && skill.trim()) {
      const skillTerm = skill.trim().toLowerCase();
      filtered = candidates.filter((c) =>
        (c.skills || []).some((s: any) => s.name.toLowerCase().includes(skillTerm))
      );
    }

    res.json({
      success: true,
      candidates: filtered,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error discovering talent', error: error.message });
  }
};

export const getRecruitmentPipeline = async (req: Request, res: Response): Promise<void> => {
  try {
    const applications = await CareerApplication.find()
      .populate('opportunity', 'title company category workMode')
      .populate('user', 'name college degree graduationYear skills careerReadinessScore')
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      pipeline: applications,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error fetching recruitment pipeline', error: error.message });
  }
};

export const updateCandidateStage = async (req: Request, res: Response): Promise<void> => {
  try {
    const { applicationId, status, notes, interviewDate } = req.body;

    if (!applicationId) {
      res.status(400).json({ message: 'Application ID is required' });
      return;
    }

    if (status && !EMPLOYER_PIPELINE_STATUSES.includes(status)) {
      res.status(400).json({
        message: `Invalid pipeline stage "${status}". Allowed values: ${EMPLOYER_PIPELINE_STATUSES.join(', ')}`,
      });
      return;
    }

    const application = await CareerApplication.findById(applicationId);
    if (!application) {
      res.status(404).json({ message: 'Application not found' });
      return;
    }

    if (status) application.status = status;
    if (notes !== undefined) application.notes = notes;
    if (interviewDate) application.interviewDate = new Date(interviewDate);

    await application.save();

    res.json({
      success: true,
      message: 'Candidate pipeline stage updated successfully.',
      application,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Error updating candidate stage', error: error.message });
  }
};
