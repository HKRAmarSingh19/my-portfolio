import mongoose from 'mongoose';
import slugify from 'slugify';

const blogPostSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Post title is required'],
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      index: true,
    },
    excerpt: {
      type: String,
      required: [true, 'Excerpt is required'],
      trim: true,
    },
    content: {
      type: String,
      required: [true, 'Article content is required'],
    },
    contentFormat: { type: String, enum: ['markdown', 'html'], default: 'markdown' },
    coverImage: {
      type: String,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    published: {
      type: Boolean,
      default: false,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    readingTime: {
      type: Number,
      default: 5,
    },
    views: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-calculate reading time & slug
blogPostSchema.pre('save', function (next) {
  if (this.isModified('title') || !this.slug) {
    this.slug = slugify(this.title, { lower: true, strict: true }) + (this.isNew ? `-${Date.now().toString().slice(-4)}` : '');
  }

  if (this.isModified('content')) {
    this.readingTime = readingTime(this.content, this.contentFormat);
  }

  if (this.isModified('published') && this.published && !this.publishedAt) {
    this.publishedAt = new Date();
  }

  next();
});

export function readingTime(content, format) {
  const text = format === 'html' ? content.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ') : content;
  return Math.max(1, Math.ceil(text.trim().split(/\s+/).length / 200));
}

const BlogPost = mongoose.model('BlogPost', blogPostSchema);
export default BlogPost;

